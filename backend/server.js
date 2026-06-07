import 'dotenv/config';           // loads .env file if present
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import { writeFileSync, unlinkSync, mkdirSync, rmSync } from 'fs';
import { tmpdir } from 'os';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const _envGemini = process.env.GEMINI_API_KEY || '';
const _envGrok   = process.env.GROK_API_KEY   || '';
const _envGroq   = process.env.GROQ_API_KEY   || '';
// Ignore placeholder values from the template .env
const GEMINI_API_KEY = (_envGemini && !_envGemini.startsWith('PASTE_') && _envGemini.length > 20) ? _envGemini : '';
const GROK_API_KEY   = (_envGrok   && !_envGrok.startsWith('PASTE_')   && _envGrok.length   > 20) ? _envGrok   : '';
const GROQ_API_KEY   = (_envGroq   && !_envGroq.startsWith('PASTE_')   && _envGroq.length   > 20) ? _envGroq   : '';

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: '512kb' }));

// Runtime key store — survives in memory across requests, can be set via POST /api/set-key
let _runtimeKey = GROK_API_KEY || GROQ_API_KEY || GEMINI_API_KEY || '';

function getKey(bodyKey) {
  return _runtimeKey || (typeof bodyKey === 'string' ? bodyKey.trim() : '');
}

app.get('/api/health', (_req, res) => {
  const provider = _runtimeKey ? detectProvider(_runtimeKey) : 'none';
  res.json({ ok: true, service: 'dsa-analyzer-api', keyConfigured: Boolean(_runtimeKey), provider });
});

/** POST /api/set-key — saves key to memory and to .env for persistence */
app.post('/api/set-key', async (req, res) => {
  const key = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
  if (!key || key.length < 20) {
    return res.status(400).json({ error: 'Key too short' });
  }
  _runtimeKey = key;
  const provider = detectProvider(key);
  // Persist to .env file so it survives server restart
  try {
    const { writeFileSync: wf } = await import('fs');
    const envPath = new URL('.env', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
    if (provider === 'grok') {
      wf(envPath, `GROK_API_KEY=${key}\n`, 'utf8');
    } else if (provider === 'groq') {
      wf(envPath, `GROQ_API_KEY=${key}\n`, 'utf8');
    } else {
      wf(envPath, `GEMINI_API_KEY=${key}\n`, 'utf8');
    }
  } catch(e) {
    console.warn('[set-key] Could not write .env:', e.message);
  }
  console.log(`[set-key] ${provider} key updated`);
  res.json({ ok: true, provider });
});

function buildAnalyzePrompt(code, lang) {
  return `You are an expert DSA reviewer. Analyze this ${lang} code and return ONLY valid JSON — no markdown, no backticks, nothing outside the JSON object.\n\nCode:\n\`\`\`${lang}\n${code}\n\`\`\`\n\nReturn this JSON:\n{"algorithm_name":"Name or Custom Algorithm","complexity_class":"constant|logarithmic|linear|linearithmic|quadratic|cubic|exponential","time_complexity":"O(...)","time_label":"One-line reason","space_complexity":"O(...)","space_label":"One-line reason","description":"One sentence","errors":[{"line":1,"type":"error|warning","message":"Short msg","detail":"Fix suggestion"}],"hints":[{"type":"tip|warning|info","text":"Hint","detail":"Why it matters"}],"explanation":{"what":"What it does","how":"How it works","when":"When to use","tradeoffs":"Key tradeoffs"},"better_methods":[{"name":"Name","time":"O(...)","space":"O(...)","description":"Why better","snippet":"Key code idea"}]}\n\nIf no errors set errors:[]. If already optimal set better_methods:[].`;
}

/** Detect which provider a key belongs to from its prefix */
function detectProvider(key) {
  if (key.startsWith('gsk_'))  return 'groq';
  if (key.startsWith('AIza'))  return 'gemini';
  if (key.startsWith('xai-'))  return 'grok';
  return 'grok'; // default — assume Grok (xAI) for unrecognised keys
}

/** Call Groq API (OpenAI-compatible, 100% free) */
async function callGroq(key, prompt) {
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 2048,
      temperature: 0.2,
    }),
  });
  const data = await r.json();
  if (!r.ok) {
    const msg = data.error?.message || '';
    if (r.status === 401) throw Object.assign(new Error('Invalid Groq key. Get a free one at console.groq.com'), { status: 401 });
    if (r.status === 429) throw Object.assign(new Error('Groq rate limit. Wait 30s and try again.'), { status: 429 });
    throw new Error(msg || `Groq error ${r.status}`);
  }
  return data.choices?.[0]?.message?.content || '{}';
}

/** Call Grok API (xAI — OpenAI-compatible) */
async function callGrok(key, prompt) {
  const r = await fetch('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
    body: JSON.stringify({
      model: 'grok-3-mini',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 2048,
      temperature: 0.2,
    }),
  });
  const data = await r.json();
  if (!r.ok) {
    const msg = data.error?.message || '';
    if (r.status === 401) throw Object.assign(new Error('Invalid Grok key. Get one at console.x.ai'), { status: 401 });
    if (r.status === 429) throw Object.assign(new Error('Grok rate limit hit. Wait a moment and try again.'), { status: 429 });
    throw new Error(msg || `Grok error ${r.status}`);
  }
  return data.choices?.[0]?.message?.content || '{}';
}

/** Call Gemini API — tries models in order */
async function callGemini(key, prompt) {
  const MODELS = ['gemini-1.5-flash', 'gemini-2.0-flash-lite', 'gemini-2.0-flash'];
  let lastErr = 'All Gemini models failed';
  for (const model of MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, maxOutputTokens: 2048 } }),
      });
      const data = await r.json();
      if (!r.ok) {
        const msg = data.error?.message || '';
        if (r.status === 401 || r.status === 403 || msg.toLowerCase().includes('api key')) {
          throw Object.assign(new Error('Invalid Gemini key. Get a free one at aistudio.google.com/apikey'), { status: 401 });
        }
        if (r.status === 429) {
          throw Object.assign(new Error('Gemini quota exhausted. Paste a Groq key instead (free at console.groq.com)'), { status: 429 });
        }
        lastErr = msg || `${model} unavailable (${r.status})`;
        continue;
      }
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      return text;
    } catch (e) {
      if (e.status === 401 || e.status === 429) throw e;
      lastErr = e.message || 'Network error';
    }
  }
  throw new Error(lastErr);
}

/** Parse + patch AI JSON response */
function parseAnalysis(raw) {
  let text = raw.replace(/```json\s*/gi, '').replace(/```\s*/gi, '').trim();
  const fi = text.indexOf('{'), li = text.lastIndexOf('}');
  if (fi !== -1 && li !== -1) text = text.slice(fi, li + 1);
  const p = JSON.parse(text);
  if (!p.algorithm_name)      p.algorithm_name      = 'Algorithm';
  if (!p.complexity_class)    p.complexity_class    = 'linear';
  if (!p.time_complexity)     p.time_complexity     = 'O(n)';
  if (!p.space_complexity)    p.space_complexity    = 'O(1)';
  if (!p.leetcode_difficulty) p.leetcode_difficulty = 'medium';
  if (!p.codeforces_rating)   p.codeforces_rating   = 1200;
  if (!p.codeforces_tier)     p.codeforces_tier     = 'Div. 3 (1200-1599)';
  if (!Array.isArray(p.errors))         p.errors         = [];
  if (!Array.isArray(p.hints))          p.hints          = [];
  if (!Array.isArray(p.topic_tags))     p.topic_tags     = [];
  if (!Array.isArray(p.better_methods)) p.better_methods = [];
  if (!p.explanation) p.explanation = {};
  return p;
}

/** POST /api/analyze — auto-detects Groq (gsk_...) or Gemini (AIza...) key */
app.post('/api/analyze', async (req, res) => {
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const lang = typeof req.body?.lang === 'string' ? req.body.lang : 'python';
  const key  = getKey(req.body?.apiKey);

  if (!code || code.length < 10) return res.status(400).json({ error: 'code must be at least 10 characters' });
  if (!key) return res.status(503).json({ error: 'No API key. Paste a free Gemini key (aistudio.google.com/apikey) or Groq key (console.groq.com) in Settings.' });

  const provider = detectProvider(key);
  const prompt   = buildAnalyzePrompt(code, lang);

  try {
    let raw;
    if (provider === 'groq')   raw = await callGroq(key, prompt);
    else if (provider === 'grok') raw = await callGrok(key, prompt);
    else                        raw = await callGemini(key, prompt);
    const parsed = parseAnalysis(raw);
    console.log(`[analyze] ✓ success via ${provider}`);
    return res.json(parsed);
  } catch (e) {
    const status = e.status || 502;
    console.warn(`[analyze] ${provider} error:`, e.message);
    return res.status(status).json({ error: e.message });
  }
});

/** POST /api/expand — generates full code for an optimization method */
app.post('/api/expand', async (req, res) => {
  const key     = getKey(req.body?.apiKey);
  const method  = typeof req.body?.method  === 'string' ? req.body.method  : '';
  const snippet = typeof req.body?.snippet === 'string' ? req.body.snippet : '';
  const lang    = typeof req.body?.lang    === 'string' ? req.body.lang    : 'python';
  const time    = req.body?.time  || '';
  const space   = req.body?.space || '';

  if (!key)    return res.status(503).json({ error: 'No API key.' });
  if (!method) return res.status(400).json({ error: 'method name required.' });

  const prompt = `Write a complete, clean, working ${lang} implementation of: ${method}\nKey idea: ${snippet}\nTime: ${time}, Space: ${space}\nReturn ONLY the code. No markdown. No explanation.`;
  const provider = detectProvider(key);
  try {
    let raw;
    if (provider === 'grok') {
      raw = await callGrok(key, prompt);
    } else if (provider === 'groq') {
      raw = await callGroq(key, prompt);
    } else {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${encodeURIComponent(key)}`;
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.1, maxOutputTokens: 1024 } }) });
      const d = await r.json();
      if (!r.ok) return res.status(r.status).json({ error: d.error?.message || 'Gemini error' });
      raw = d.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }
    const code = raw.replace(/```[\w]*/g, '').replace(/```/g, '').trim();
    return res.json({ code });
  } catch (e) { return res.status(500).json({ error: e.message }); }
});

/** POST /api/convert — converts code between languages */
app.post('/api/convert', async (req, res) => {
  const key      = getKey(req.body?.apiKey);
  const code     = typeof req.body?.code     === 'string' ? req.body.code.trim() : '';
  const fromLang = typeof req.body?.fromLang === 'string' ? req.body.fromLang   : 'python';
  const toLang   = typeof req.body?.toLang   === 'string' ? req.body.toLang     : 'javascript';

  if (!key)  return res.status(503).json({ error: 'No API key.' });
  if (!code) return res.status(400).json({ error: 'No code provided.' });

  const prompt = `Convert this ${fromLang} code to ${toLang}.\n\nCode:\n\`\`\`${fromLang}\n${code}\n\`\`\`\n\nRules: Same logic. Idiomatic ${toLang}. Include imports. Return ONLY the code, no markdown.`;
  const provider = detectProvider(key);
  try {
    let raw;
    if (provider === 'grok') {
      raw = await callGrok(key, prompt);
    } else if (provider === 'groq') {
      raw = await callGroq(key, prompt);
    } else {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${encodeURIComponent(key)}`;
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.1, maxOutputTokens: 2048 } }) });
      const d = await r.json();
      if (!r.ok) return res.status(r.status).json({ error: d.error?.message || 'Gemini error' });
      raw = d.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }
    const converted = raw.replace(/```[\w]*/g, '').replace(/```/g, '').trim();
    return res.json({ code: converted });
  } catch (e) { return res.status(500).json({ error: e.message }); }
});

/** POST /api/run — body: { code, lang, stdin? } — executes code locally */
app.post('/api/run', async (req, res) => {
  const code  = typeof req.body?.code  === 'string' ? req.body.code  : '';
  const lang  = typeof req.body?.lang  === 'string' ? req.body.lang  : 'python';
  const stdin = typeof req.body?.stdin === 'string' ? req.body.stdin : '';

  if (!code || code.length < 5) {
    return res.status(400).json({ error: 'No code provided.' });
  }

  const tmpDir = path.join(tmpdir(), 'dsa-runner');
  try { mkdirSync(tmpDir, { recursive: true }); } catch {}
  const ts = Date.now();

  // ── Python / JavaScript: run directly ──────────────────
  if (lang === 'python' || lang === 'javascript') {
    const RUNNERS = {
      python:     { ext: 'py', cmd: ['python', '-u'], fallback: 'python3' },
      javascript: { ext: 'js', cmd: ['node'],          fallback: null },
    };
    const runner = RUNNERS[lang];
    const filePath = path.join(tmpDir, `code_${ts}.${runner.ext}`);
    writeFileSync(filePath, code, 'utf8');
    const start = Date.now();

    function tryRun(cmdArr, onDone) {
      const [bin, ...args] = cmdArr;
      const proc = spawn(bin, [...args, filePath], {
        timeout: 10000,
        env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
      });
      let out = '', err = '';
      if (stdin) proc.stdin.end(stdin);
      proc.stdout.on('data', d => { out += d; if (out.length > 8192) proc.kill(); });
      proc.stderr.on('data', d => { err += d; if (err.length > 4096) proc.kill(); });
      proc.on('close', (code, signal) => onDone(out, err, code ?? 1, signal));
      proc.on('error', (e) => onDone('', e.message, 1, null));
    }

    function cleanup() { try { unlinkSync(filePath); } catch {} }

    tryRun(runner.cmd, (out, err, exitCode, signal) => {
      // If command not found and there is a fallback (python → python3)
      if (exitCode !== 0 && (err.includes('not recognized') || err.includes('No such file')) && runner.fallback) {
        tryRun([runner.fallback], (out2, err2, code2, sig2) => {
          cleanup();
          const elapsed = Date.now() - start;
          if (sig2 === 'SIGTERM' || out2.length >= 8192)
            err2 = (err2 || '') + '\n⚠ Output truncated (8 KB / 10s limit)';
          res.json({ output: out2.slice(0, 8192), error: err2.slice(0, 2048), exitCode: code2, time: elapsed });
        });
      } else {
        cleanup();
        const elapsed = Date.now() - start;
        if (signal === 'SIGTERM' || out.length >= 8192)
          err = (err || '') + '\n⚠ Output truncated (8 KB / 10s limit)';
        res.json({ output: out.slice(0, 8192), error: err.slice(0, 2048), exitCode, time: elapsed });
      }
    });
    return;
  }

  // ── C++ : compile with g++ then run ────────────────────
  if (lang === 'cpp') {
    const srcPath = path.join(tmpDir, `code_${ts}.cpp`);
    const exePath = path.join(tmpDir, `code_${ts}.exe`);

    // Auto-inject headers if missing
    const hasIncludes = code.includes('#include');
    const withHeaders = hasIncludes ? code
      : `#include <bits/stdc++.h>\nusing namespace std;\n\n${code}`;

    // Auto-wrap in main() if no main() found — lets users run algorithm snippets
    const hasMain = /int\s+main\s*\(/.test(withHeaders);
    const cppCode = hasMain ? withHeaders
      : `${withHeaders}\n\nint main() {\n    // Auto-generated main: your function was defined above.\n    // To test it, add a main() that calls your function.\n    cout << "Function defined successfully. Add a main() to test it." << endl;\n    return 0;\n}\n`;

    writeFileSync(srcPath, cppCode, 'utf8');
    const start = Date.now();

    // Step 1: compile
    const compiler = spawn('g++', ['-o', exePath, '-std=c++17', '-O2', srcPath], { timeout: 15000 });
    let compileErr = '';
    compiler.stderr.on('data', d => { compileErr += d; });

    compiler.on('error', (e) => {
      // g++ not installed
      try { unlinkSync(srcPath); } catch {}
      if (e.code === 'ENOENT') {
        return res.json({
          output: '',
          error: '⚡ g++ not found. Install MinGW-w64 (Windows) or GCC (Linux/Mac) to run C++ code.\n\nQuick install options:\n  Windows: https://winlibs.com  (add bin/ to PATH)\n  Mac:     brew install gcc\n  Linux:   sudo apt install g++',
          exitCode: 127,
          time: 0,
          compilerMissing: true,
        });
      }
      return res.json({ output: '', error: e.message, exitCode: 1, time: 0 });
    });

    compiler.on('close', (compileCode) => {
      if (compileCode !== 0) {
        // Compilation failed
        try { unlinkSync(srcPath); } catch {}
        try { unlinkSync(exePath); } catch {}
        const elapsed = Date.now() - start;
        return res.json({ output: '', error: compileErr.slice(0, 4096), exitCode: compileCode, time: elapsed });
      }

      // Step 2: run the compiled binary
      const proc = spawn(exePath, [], {
        timeout: 10000,
        env: process.env,
        cwd: tmpDir,
      });
      let out = '', runErr = '';
      if (stdin) proc.stdin.end(stdin);
      proc.stdout.on('data', d => { out += d; if (out.length > 8192) proc.kill(); });
      proc.stderr.on('data', d => { runErr += d; });
      proc.on('close', (runCode, signal) => {
        try { unlinkSync(srcPath); } catch {}
        try { unlinkSync(exePath); } catch {}
        const elapsed = Date.now() - start;
        if (signal === 'SIGTERM' || out.length >= 8192)
          runErr = (runErr || '') + '\n⚠ Output truncated (8 KB / 10s limit)';
        res.json({ output: out.slice(0, 8192), error: runErr.slice(0, 2048), exitCode: runCode ?? 1, time: elapsed });
      });
      proc.on('error', (e) => {
        try { unlinkSync(srcPath); } catch {}
        try { unlinkSync(exePath); } catch {}
        res.json({ output: '', error: e.message, exitCode: 1, time: Date.now() - start });
      });
    });
    return;
  }

  // ── Java : compile with javac then run ─────────────────
  if (lang === 'java') {
    // Wrap in a class if the user didn't write one
    const needsWrap = !code.includes('class ');
    const finalCode = needsWrap
      ? `public class Main {\n  public static void main(String[] args) throws Exception {\n${code.split('\n').map(l => '    ' + l).join('\n')}\n  }\n}`
      : code;
    const className = (() => {
      const m = finalCode.match(/public\s+class\s+(\w+)/);
      return m ? m[1] : 'Main';
    })();
    const javaDir = path.join(tmpDir, `java_${ts}`);
    mkdirSync(javaDir, { recursive: true });
    const srcPath = path.join(javaDir, `${className}.java`);
    writeFileSync(srcPath, finalCode, 'utf8');
    const start = Date.now();

    function cleanup() {
      try { rmSync(javaDir, { recursive: true, force: true }); } catch {}
    }

    const compiler = spawn('javac', [srcPath], { timeout: 15000 });
    let compileErr = '';
    compiler.stderr.on('data', d => { compileErr += d; });

    compiler.on('error', (e) => {
      cleanup();
      if (e.code === 'ENOENT') {
        return res.json({
          output: '',
          error: '⚡ javac not found. Install the JDK to run Java code.\n\nQuick install:\n  https://adoptium.net  (Temurin JDK)',
          exitCode: 127,
          time: 0,
          compilerMissing: true,
        });
      }
      return res.json({ output: '', error: e.message, exitCode: 1, time: 0 });
    });

    compiler.on('close', (compileCode) => {
      if (compileCode !== 0) {
        cleanup();
        const elapsed = Date.now() - start;
        return res.json({ output: '', error: compileErr.slice(0, 4096), exitCode: compileCode, time: elapsed });
      }

      const proc = spawn('java', ['-cp', javaDir, className], { timeout: 10000 });
      let out = '', runErr = '';
      if (stdin) proc.stdin.end(stdin);
      proc.stdout.on('data', d => { out += d; if (out.length > 8192) proc.kill(); });
      proc.stderr.on('data', d => { runErr += d; });
      proc.on('close', (runCode, signal) => {
        cleanup();
        const elapsed = Date.now() - start;
        if (signal === 'SIGTERM' || out.length >= 8192)
          runErr = (runErr || '') + '\n⚠ Output truncated (8 KB / 10s limit)';
        res.json({ output: out.slice(0, 8192), error: runErr.slice(0, 2048), exitCode: runCode ?? 1, time: elapsed });
      });
      proc.on('error', (e) => {
        cleanup();
        res.json({ output: '', error: e.message, exitCode: 1, time: Date.now() - start });
      });
    });
    return;
  }

  // ── Fallback ────────────────────────────────────────────
  return res.json({
    output: '',
    error: `Run not supported for language: ${lang}`,
    exitCode: 1,
    time: 0,
  });
});

const frontendDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendDir));
app.get('*', (_req, res, next) => {
  if (_req.path.startsWith('/api')) return next();
  res.sendFile(path.join(frontendDir, 'index.html'), (err) => {
    if (err) next();
  });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`DSA Analyzer API http://localhost:${PORT}`);
  console.log(`  GET  /api/health`);
  console.log(`  POST /api/analyze`);
  if (_runtimeKey) {
    const p = detectProvider(_runtimeKey);
    console.log(`  API key: set ✓  (provider: ${p})`);
  } else {
    console.log('  API key: not set — enter your Grok key (console.x.ai) or Gemini key (aistudio.google.com/apikey)');
  }
});
