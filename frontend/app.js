/* ── DSA Analyzer — app.js ─────────────────────────────── */
const state = {
  apiKey:        localStorage.getItem('dsa_api_key') || '',
  lang:          'python',
  autoAnalyze:   localStorage.getItem('dsa_auto') === 'true',
  debounceMs:    parseInt(localStorage.getItem('dsa_debounce') || '8000'),
  history:       JSON.parse(localStorage.getItem('dsa_history') || '[]'),
  analyzing:     false,
  debounceTimer: null,
  editor:        null,
  lastCallTs:    0,
};

const BACKEND = location.protocol === 'file:' ? 'http://localhost:3000' : '';

/* ── Samples ────────────────────────────────────────────── */
const SAMPLES = {
  bubble:{python:`def bubble_sort(arr):\n    n = len(arr)\n    for i in range(n):\n        swapped = False\n        for j in range(0, n - i - 1):\n            if arr[j] > arr[j + 1]:\n                arr[j], arr[j + 1] = arr[j + 1], arr[j]\n                swapped = True\n        if not swapped:\n            break\n    return arr`,javascript:`function bubbleSort(arr) {\n  const n = arr.length;\n  for (let i = 0; i < n; i++) {\n    let swapped = false;\n    for (let j = 0; j < n - i - 1; j++) {\n      if (arr[j] > arr[j + 1]) {\n        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];\n        swapped = true;\n      }\n    }\n    if (!swapped) break;\n  }\n  return arr;\n}`,java:`public int[] bubbleSort(int[] arr) {\n    int n = arr.length;\n    for (int i = 0; i < n - 1; i++) {\n        boolean swapped = false;\n        for (int j = 0; j < n - i - 1; j++) {\n            if (arr[j] > arr[j + 1]) {\n                int temp = arr[j]; arr[j] = arr[j+1]; arr[j+1] = temp;\n                swapped = true;\n            }\n        }\n        if (!swapped) break;\n    }\n    return arr;\n}`,cpp:`vector<int> bubbleSort(vector<int> arr) {\n    int n = arr.size();\n    for (int i = 0; i < n - 1; i++) {\n        bool swapped = false;\n        for (int j = 0; j < n - i - 1; j++)\n            if (arr[j] > arr[j+1]) { swap(arr[j], arr[j+1]); swapped = true; }\n        if (!swapped) break;\n    }\n    return arr;\n}`},
  binary:{python:`def binary_search(arr, target):\n    left, right = 0, len(arr) - 1\n    while left <= right:\n        mid = left + (right - left) // 2\n        if arr[mid] == target: return mid\n        elif arr[mid] < target: left = mid + 1\n        else: right = mid - 1\n    return -1`,javascript:`function binarySearch(arr, target) {\n  let left = 0, right = arr.length - 1;\n  while (left <= right) {\n    const mid = left + Math.floor((right - left) / 2);\n    if (arr[mid] === target) return mid;\n    else if (arr[mid] < target) left = mid + 1;\n    else right = mid - 1;\n  }\n  return -1;\n}`,java:`public int binarySearch(int[] arr, int target) {\n    int left = 0, right = arr.length - 1;\n    while (left <= right) {\n        int mid = left + (right - left) / 2;\n        if (arr[mid] == target) return mid;\n        else if (arr[mid] < target) left = mid + 1;\n        else right = mid - 1;\n    }\n    return -1;\n}`,cpp:`int binarySearch(vector<int>& arr, int target) {\n    int left = 0, right = arr.size() - 1;\n    while (left <= right) {\n        int mid = left + (right - left) / 2;\n        if (arr[mid] == target) return mid;\n        else if (arr[mid] < target) left = mid + 1;\n        else right = mid - 1;\n    }\n    return -1;\n}`},
  bfs:{python:`from collections import deque\n\ndef bfs(graph, start):\n    visited = set([start])\n    queue = deque([start])\n    result = []\n    while queue:\n        node = queue.popleft()\n        result.append(node)\n        for neighbor in graph.get(node, []):\n            if neighbor not in visited:\n                visited.add(neighbor)\n                queue.append(neighbor)\n    return result`,javascript:`function bfs(graph, start) {\n  const visited = new Set([start]);\n  const queue = [start], result = [];\n  while (queue.length > 0) {\n    const node = queue.shift();\n    result.push(node);\n    for (const n of (graph[node] || []))\n      if (!visited.has(n)) { visited.add(n); queue.push(n); }\n  }\n  return result;\n}`,java:`public List<Integer> bfs(Map<Integer,List<Integer>> graph, int start) {\n    Set<Integer> visited = new HashSet<>();\n    Queue<Integer> queue = new LinkedList<>();\n    List<Integer> result = new ArrayList<>();\n    queue.offer(start); visited.add(start);\n    while (!queue.isEmpty()) {\n        int node = queue.poll(); result.add(node);\n        for (int n : graph.getOrDefault(node, List.of()))\n            if (!visited.contains(n)) { visited.add(n); queue.offer(n); }\n    }\n    return result;\n}`,cpp:`vector<int> bfs(unordered_map<int,vector<int>>& graph, int start) {\n    unordered_set<int> visited; queue<int> q; vector<int> result;\n    q.push(start); visited.insert(start);\n    while (!q.empty()) {\n        int node = q.front(); q.pop(); result.push_back(node);\n        for (int n : graph[node])\n            if (!visited.count(n)) { visited.insert(n); q.push(n); }\n    }\n    return result;\n}`},
  dp:{python:`def fibonacci_dp(n):\n    if n <= 1: return n\n    dp = [0] * (n + 1)\n    dp[1] = 1\n    for i in range(2, n + 1):\n        dp[i] = dp[i-1] + dp[i-2]\n    return dp[n]`,javascript:`function fibDP(n) {\n  if (n <= 1) return n;\n  const dp = new Array(n+1).fill(0);\n  dp[1] = 1;\n  for (let i = 2; i <= n; i++) dp[i] = dp[i-1] + dp[i-2];\n  return dp[n];\n}`,java:`public int fibDP(int n) {\n    if (n <= 1) return n;\n    int[] dp = new int[n+1];\n    dp[1] = 1;\n    for (int i = 2; i <= n; i++) dp[i] = dp[i-1] + dp[i-2];\n    return dp[n];\n}`,cpp:`int fibDP(int n) {\n    if (n <= 1) return n;\n    vector<int> dp(n+1); dp[1] = 1;\n    for (int i = 2; i <= n; i++) dp[i] = dp[i-1] + dp[i-2];\n    return dp[n];\n}`},
  merge:{python:`def merge_sort(arr):\n    if len(arr) <= 1: return arr\n    mid = len(arr) // 2\n    left = merge_sort(arr[:mid])\n    right = merge_sort(arr[mid:])\n    result, i, j = [], 0, 0\n    while i < len(left) and j < len(right):\n        if left[i] <= right[j]: result.append(left[i]); i += 1\n        else: result.append(right[j]); j += 1\n    result.extend(left[i:]); result.extend(right[j:])\n    return result`,javascript:`function mergeSort(arr) {\n  if (arr.length <= 1) return arr;\n  const mid = Math.floor(arr.length / 2);\n  return merge(mergeSort(arr.slice(0, mid)), mergeSort(arr.slice(mid)));\n}\nfunction merge(l, r) {\n  const res = []; let i = 0, j = 0;\n  while (i < l.length && j < r.length) res.push(l[i] <= r[j] ? l[i++] : r[j++]);\n  return res.concat(l.slice(i)).concat(r.slice(j));\n}`,java:`public int[] mergeSort(int[] arr) {\n    if (arr.length <= 1) return arr;\n    int mid = arr.length / 2;\n    return merge(mergeSort(Arrays.copyOfRange(arr,0,mid)), mergeSort(Arrays.copyOfRange(arr,mid,arr.length)));\n}`,cpp:`vector<int> mergeSort(vector<int> a) {\n    if (a.size()<=1) return a;\n    int mid=a.size()/2;\n    auto l=mergeSort({a.begin(),a.begin()+mid}), r=mergeSort({a.begin()+mid,a.end()});\n    vector<int> res; merge(l.begin(),l.end(),r.begin(),r.end(),back_inserter(res)); return res;\n}`},
  dijkstra:{python:`import heapq\n\ndef dijkstra(graph, start):\n    dist = {node: float('inf') for node in graph}\n    dist[start] = 0\n    heap = [(0, start)]\n    while heap:\n        d, node = heapq.heappop(heap)\n        if d > dist[node]: continue\n        for neighbor, weight in graph[node]:\n            nd = d + weight\n            if nd < dist[neighbor]:\n                dist[neighbor] = nd\n                heapq.heappush(heap, (nd, neighbor))\n    return dist`,javascript:`function dijkstra(graph, start) {\n  const dist = {};\n  for (const n in graph) dist[n] = Infinity;\n  dist[start] = 0;\n  const pq = [[0, start]];\n  while (pq.length) {\n    pq.sort((a,b)=>a[0]-b[0]);\n    const [d, node] = pq.shift();\n    if (d > dist[node]) continue;\n    for (const [nb, w] of graph[node]||[]) {\n      if (d+w < dist[nb]) { dist[nb]=d+w; pq.push([d+w,nb]); }\n    }\n  }\n  return dist;\n}`,java:`// Dijkstra with PriorityQueue\nimport java.util.*;\npublic int[] dijkstra(int[][] graph, int src) {\n    int n = graph.length;\n    int[] dist = new int[n];\n    Arrays.fill(dist, Integer.MAX_VALUE);\n    dist[src] = 0;\n    PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(a -> a[0]));\n    pq.offer(new int[]{0, src});\n    while (!pq.isEmpty()) {\n        int[] cur = pq.poll();\n        int d = cur[0], u = cur[1];\n        if (d > dist[u]) continue;\n        for (int[] e : graph[u]) {\n            if (dist[u] + e[1] < dist[e[0]]) {\n                dist[e[0]] = dist[u] + e[1];\n                pq.offer(new int[]{dist[e[0]], e[0]});\n            }\n        }\n    }\n    return dist;\n}`,cpp:`// Dijkstra with priority_queue\nvector<int> dijkstra(vector<vector<pair<int,int>>>& graph, int src) {\n    int n = graph.size();\n    vector<int> dist(n, INT_MAX);\n    dist[src] = 0;\n    priority_queue<pair<int,int>, vector<pair<int,int>>, greater<>> pq;\n    pq.push({0, src});\n    while (!pq.empty()) {\n        auto [d, u] = pq.top(); pq.pop();\n        if (d > dist[u]) continue;\n        for (auto [v, w] : graph[u])\n            if (dist[u]+w < dist[v]) { dist[v]=dist[u]+w; pq.push({dist[v],v}); }\n    }\n    return dist;\n}`}
};

const COMPLEXITY_SPECTRUM = [
  {label:'O(1)',      pct:4,  color:'#22c78e', class:'constant'},
  {label:'O(log n)', pct:12, color:'#4a9eff', class:'logarithmic'},
  {label:'O(n)',      pct:28, color:'#a78bfa', class:'linear'},
  {label:'O(n log n)',pct:46, color:'#f0a030', class:'linearithmic'},
  {label:'O(n²)',     pct:66, color:'#f07840', class:'quadratic'},
  {label:'O(n³)',     pct:82, color:'#f05050', class:'cubic'},
  {label:'O(2ⁿ)',     pct:100,color:'#e040fb', class:'exponential'},
];
const CLASS_COLORS = {
  constant:'#22c78e',logarithmic:'#4a9eff',linear:'#a78bfa',
  linearithmic:'#f0a030',quadratic:'#f07840',cubic:'#f05050',exponential:'#e040fb'
};
const LANG_MODE = {python:'python',javascript:'javascript',java:'text/x-java',cpp:'text/x-c++src'};

/* ── DOM helpers ────────────────────────────────────────── */
const el       = id  => document.getElementById(id);
const setText  = (id,v)=> { const e=el(id); if(e) e.textContent=v; };
const setHTML  = (id,v)=> { const e=el(id); if(e) e.innerHTML=v; };

/* ══════════════════════════════════════════════════════════
   ANTHROPIC CLAUDE API (via backend proxy)
   All analysis goes through the Node backend → Claude API.
   Anthropic blocks direct browser CORS calls, so the backend
   is the only path. This is also more secure (key never in JS).
   ══════════════════════════════════════════════════════════ */

// Result cache — same code + lang returns instantly, expires in 5 min
const _cache = new Map();

async function callGemini(code, lang) {   // kept as "callGemini" to avoid renaming all callers
  const key = state.apiKey.trim();
  if (!key || key.length < 20) throw new Error('no-key');

  const ck = lang + '::' + code.slice(0, 300);
  if (_cache.has(ck)) return _cache.get(ck);

  const res = await fetch(`${BACKEND}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: code.slice(0, 4000), lang, apiKey: key })
  });

  const data = await res.json();

  if (!res.ok) {
    if (res.status === 401) throw new Error('bad-key');
    if (res.status === 429) throw new Error('quota-exhausted');
    if (res.status === 503 && (data.error || '').includes('No API key')) throw new Error('no-key');
    throw new Error(data.error || 'analysis-failed');
  }

  if (!data.algorithm_name) throw new Error('incomplete');
  _cache.set(ck, data);
  setTimeout(() => _cache.delete(ck), 300_000);
  return data;
}


function buildPrompt(code, lang) {
  // Use a system-style instruction that makes it crystal clear: JSON only.
  // Avoid putting a JSON template with real values in the prompt body —
  // some models echo it back verbatim instead of filling it in.
  return `You are a DSA complexity analyzer. Analyze the ${lang} code below and respond with ONLY a JSON object. No markdown. No explanation. No backticks. Raw JSON only.

Required JSON fields:
- algorithm_name: string (e.g. "Bubble Sort")
- complexity_class: one of: constant, logarithmic, linear, linearithmic, quadratic, cubic, exponential
- time_complexity: string (e.g. "O(n²)")
- time_label: string (brief label, e.g. "Quadratic")
- space_complexity: string (e.g. "O(1)")
- space_label: string
- description: string (1-2 sentence description)
- leetcode_difficulty: one of: easy, medium, hard
- difficulty_reason: string (why this difficulty)
- codeforces_rating: number (800-3500)
- codeforces_tier: string (e.g. "Div. 3 (800-1199)")
- topic_tags: array of strings (e.g. ["sorting", "arrays"])
- errors: array of {type, message, line?, detail?} objects (empty array if no errors)
- hints: array of {type, text, detail?} objects (empty array if no hints)
- explanation: object with fields: what, how, when, tradeoffs (all strings)
- better_methods: array of {name, time, space, description, snippet?} objects

Code to analyze:
\`\`\`${lang}
${code.slice(0, 1000)}
\`\`\`

Respond with the JSON object only. Start your response with { and end with }.`;
}

/* ══════════════════════════════════════════════════════════
   RUN ANALYSIS
   ══════════════════════════════════════════════════════════ */
async function runAnalysis() {
  if (state.analyzing) return;
  const code = state.editor.getValue().trim();
  if (!code || code.length < 5) return;
  if (!state.apiKey || state.apiKey.length < 10) { showNoApiKey(); return; }

  state.analyzing = true;
  showAnalyzing(true);

  try {
    const result = await callGemini(code, state.lang);
    renderResults(result);
    saveToHistory(result, code);
    saveMistake(result);
    updateApiStatus(true);
  } catch (e) {
    const msg = e.message;
    console.error('[DSA] runAnalysis error:', msg);
    if (msg === 'no-key') {
      showNoApiKey();
    } else if (msg === 'bad-key') {
      showError('Invalid API key — open Settings and paste a fresh key from aistudio.google.com/apikey');
      updateApiStatus(false);
    } else if (msg === 'quota-exhausted') {
      showQuotaError();
    } else if (msg === 'network-error') {
      showError('Network error — check your internet connection and try again.');
    } else {
      // Show full error so user can see exactly what failed
      showError(msg || 'Analysis failed — check browser console (F12) for details.');
    }
  } finally {
    state.analyzing = false;
    showAnalyzing(false);
  }
}

/* ══════════════════════════════════════════════════════════
   RUN CODE
   ══════════════════════════════════════════════════════════ */
async function runCode() {
  const code = state.editor.getValue().trim();
  if (!code) return;

  const terminal   = el('terminal');
  const termBody   = el('terminalBody');
  const termTime   = el('terminalTime');
  const stdinRow   = el('terminalInputRow');
  const stdinInput = el('stdinInput');

  terminal.style.display = 'flex';
  termBody.innerHTML = '<span style="color:var(--green)">$ </span><span style="color:var(--muted)">Running…</span>';
  termTime.textContent = '';
  stdinRow.style.display = 'none';

  /* ── JavaScript: execute in browser sandbox ─────────── */
  if (state.lang === 'javascript') {
    const t0 = performance.now();
    const logs = [];
    const orig = { log: console.log, warn: console.warn, error: console.error };
    console.log   = (...a) => { logs.push(a.map(String).join(' ')); orig.log(...a); };
    console.warn  = (...a) => { logs.push('⚠ ' + a.map(String).join(' ')); orig.warn(...a); };
    console.error = (...a) => { logs.push('✖ ' + a.map(String).join(' ')); orig.error(...a); };
    let errOut = '';
    try {
      const ret = new Function(code)();
      if (ret !== undefined) logs.push('→ ' + String(ret));
    } catch (e) { errOut = e.toString(); }
    finally { Object.assign(console, orig); }
    termTime.textContent = Math.round(performance.now() - t0) + 'ms';
    termBody.innerHTML = errOut
      ? `<pre style="color:var(--red);margin:0;white-space:pre-wrap">${escapeHtml(errOut)}</pre>`
      : `<pre style="color:#e2e8f0;margin:0;white-space:pre-wrap">${escapeHtml(logs.join('\n') || '(no output)')}</pre>`;
    return;
  }

  /* ── Python / C++ / Java: send to backend ───────────── */
  const stdin = stdinInput?.value || '';
  try {
    const r = await fetch(`${BACKEND}/api/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, lang: state.lang, stdin })
    });
    const data = await r.json();
    termTime.textContent = data.time ? data.time + 'ms' : '';

    if (data.compilerMissing) {
      const links = {
        cpp: 'https://winlibs.com  (Windows) | brew install gcc  (Mac) | sudo apt install g++  (Linux)',
        java: 'https://adoptium.net  (Temurin JDK)',
        c: 'Same as C++ — install gcc/MinGW'
      };
      termBody.innerHTML = `
        <div style="color:var(--amber);font-weight:600;margin-bottom:8px">⚡ Compiler not installed</div>
        <div style="color:var(--muted);font-size:12px;line-height:1.8">
          ${escapeHtml(data.error || '')}<br><br>
          <strong style="color:var(--text)">Install:</strong> ${links[state.lang] || ''}<br><br>
          <strong style="color:var(--text)">Or use an online compiler:</strong><br>
          <span style="color:var(--blue)">godbolt.org &nbsp;·&nbsp; onlinegdb.com &nbsp;·&nbsp; replit.com</span>
        </div>`;
      return;
    }

    let html = '';
    if (data.output) html += `<pre style="margin:0;white-space:pre-wrap;color:#e2e8f0">${escapeHtml(data.output)}</pre>`;
    if (data.error)  html += `<pre style="margin:0;white-space:pre-wrap;color:var(--red)">${escapeHtml(data.error)}</pre>`;
    if (!html)       html  = '<span style="color:var(--muted)">No output.</span>';
    if (data.exitCode != null && data.exitCode !== 0)
      html += `<div style="margin-top:6px;color:var(--hint);font-size:11px">Exit code: ${data.exitCode}</div>`;
    termBody.innerHTML = html;
    stdinRow.style.display = 'flex';

  } catch (e) {
    const isCompiled = ['cpp', 'java', 'c'].includes(state.lang);
    termBody.innerHTML = `
      <div style="color:var(--amber);font-weight:600;margin-bottom:8px">⚠ Backend not running</div>
      <div style="color:var(--muted);font-size:12px;line-height:1.8">
        Start it: <code style="color:var(--green)">cd backend &amp;&amp; npm run dev</code><br><br>
        ${isCompiled ? `Or use an online compiler:<br><span style="color:var(--blue)">godbolt.org &nbsp;·&nbsp; onlinegdb.com</span><br><br>` : ''}
        Or switch to <strong style="color:var(--text)">JavaScript</strong> — runs instantly in the browser.
      </div>`;
  }
}

/* ══════════════════════════════════════════════════════════
   RENDER RESULTS
   ══════════════════════════════════════════════════════════ */
function renderResults(r) {
  const emptyEl = el('complexityEmpty'), cardsEl = el('complexityCards');
  if (emptyEl) emptyEl.style.display = 'none';
  if (cardsEl) cardsEl.style.display = 'flex';

  setText('timeVal',  r.time_complexity  || 'O(?)');
  setText('timeSub',  r.time_label       || '');
  setText('spaceVal', r.space_complexity || 'O(?)');
  setText('spaceSub', r.space_label      || '');

  const cls      = r.complexity_class || 'linear';
  const clsColor = CLASS_COLORS[cls]  || '#a78bfa';
  const spec     = COMPLEXITY_SPECTRUM.find(s => s.class === cls) || COMPLEXITY_SPECTRUM[2];

  const timeFill = el('timeFill');
  if (timeFill)  { timeFill.style.background = clsColor; setTimeout(() => timeFill.style.width = spec.pct + '%', 50); }
  const spaceFill = el('spaceFill');
  if (spaceFill) setTimeout(() => spaceFill.style.width = Math.min(spec.pct * 0.6, 45) + '%', 50);

  setText('algoName', r.algorithm_name || 'Algorithm');
  setText('algoDesc', r.description    || '');
  const ac = el('algoClass');
  if (ac) { ac.textContent = cls[0].toUpperCase() + cls.slice(1); ac.style.background = clsColor + '22'; ac.style.color = clsColor; }

  const diff = (r.leetcode_difficulty || 'medium').toLowerCase();
  const diffBadge = el('difficultyBadge');
  if (diffBadge) { diffBadge.textContent = diff[0].toUpperCase() + diff.slice(1); diffBadge.className = 'difficulty-badge ' + diff; }
  setText('difficultyReason', r.difficulty_reason || '');
  const segEasy = el('diffSegEasy'), segMed = el('diffSegMed'), segHard = el('diffSegHard');
  if (segEasy) segEasy.className = 'difficulty-segment easy'   + (diff === 'easy' || diff === 'medium' || diff === 'hard' ? ' active' : '');
  if (segMed)  segMed.className  = 'difficulty-segment medium' + (diff === 'medium' || diff === 'hard' ? ' active' : '');
  if (segHard) segHard.className = 'difficulty-segment hard'   + (diff === 'hard' ? ' active' : '');

  const cfRating = parseInt(r.codeforces_rating) || 800;
  setText('cfTierLabel', r.codeforces_tier || '');
  const cfBadge = el('cfRatingBadge');
  if (cfBadge) { cfBadge.textContent = cfRating; cfBadge.className = 'cf-rating-badge ' + getCfColorClass(cfRating); }
  const cfPct = Math.min(100, Math.max(0, ((cfRating - 800) / 2700) * 100)).toFixed(1);
  setTimeout(() => { const f = el('cfBarFill'); if (f) { f.style.width = cfPct + '%'; f.style.background = getCfBarColor(cfRating); } }, 80);

  const tagsEl = el('topicTagsRow');
  if (tagsEl) tagsEl.innerHTML = (r.topic_tags || []).map(t => `<span class="topic-tag">${escapeHtml(t)}</span>`).join('');

  setHTML('chartBars', COMPLEXITY_SPECTRUM.map(s => {
    const a = s.class === cls;
    return `<div class="chart-row ${a ? 'chart-row-active' : ''}">
      <span class="chart-row-label" style="${a ? 'color:' + s.color : ''}">${s.label}</span>
      <div class="chart-row-bar" style="width:${s.pct}%;background:${a ? s.color : '#2a3347'};${a ? 'box-shadow:0 0 8px ' + s.color + '80' : ''}"></div>
    </div>`;
  }).join(''));

  const errors = r.errors || [];
  const badge = el('errorBadge');
  if (badge) { badge.style.display = errors.length ? 'flex' : 'none'; if (errors.length) badge.textContent = errors.length; }
  setHTML('errorsList', errors.length
    ? errors.map(e => `<div class="issue-block ${e.type || 'error'}">
        <div class="issue-header"><span class="issue-type">${e.type || 'error'}</span>${e.line ? `<span class="issue-line">Line ${e.line}</span>` : ''}</div>
        <div class="issue-msg">${escapeHtml(e.message || '')}</div>
        ${e.detail ? `<div class="issue-detail">${escapeHtml(e.detail)}</div>` : ''}
      </div>`).join('')
    : `<div class="empty-state"><div class="empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="20 6 9 17 4 12"/></svg></div><div class="empty-title" style="color:var(--green)">No errors!</div><div class="empty-sub">Code looks clean</div></div>`
  );

  const hints = r.hints || [];
  setHTML('hintsList', hints.length
    ? hints.map(h => `<div class="issue-block ${h.type || 'tip'}">
        <div class="issue-header"><span class="issue-type">${h.type || 'tip'}</span></div>
        <div class="issue-msg">${escapeHtml(h.text || '')}</div>
        ${h.detail ? `<div class="issue-detail">${escapeHtml(h.detail)}</div>` : ''}
      </div>`).join('')
    : `<div class="empty-state"><div class="empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg></div><div class="empty-title">No extra hints</div><div class="empty-sub">Code follows best practices</div></div>`
  );

  const exp = r.explanation || {};
  setHTML('explainContent', `<div class="explain-block">
    ${exp.what ? `<h3>What it does</h3><p>${escapeHtml(exp.what)}</p>` : ''}
    ${exp.how  ? `<h3>How it works</h3><p>${escapeHtml(exp.how)}</p>`  : ''}
    ${exp.when ? `<h3>When to use</h3><p>${escapeHtml(exp.when)}</p>`  : ''}
    ${exp.tradeoffs ? `<h3>Tradeoffs</h3><p>${escapeHtml(exp.tradeoffs)}</p>` : ''}
  </div>`);

  const better = r.better_methods || [];
  window._lastBetterMethods = better;
  setHTML('optimizeContent', better.length
    ? better.map((b, i) => `<div class="opt-card">
        <div class="opt-card-header">
          <div class="opt-name">${escapeHtml(b.name || '')}</div>
          <div class="opt-badges">
            <span class="opt-badge time">T: ${escapeHtml(b.time || '')}</span>
            <span class="opt-badge space">S: ${escapeHtml(b.space || '')}</span>
          </div>
        </div>
        <div class="opt-desc">${escapeHtml(b.description || '')}</div>
        ${b.snippet ? `<div class="opt-code">${escapeHtml(b.snippet)}</div>` : ''}
        <div class="opt-actions">
          <button class="apply-btn" onclick="applyOptimization(${i})">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
            Apply this solution
          </button>
          <span class="apply-hint">Replaces your current code</span>
        </div>
      </div>`).join('')
    : `<div class="empty-state"><div class="empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg></div><div class="empty-title" style="color:var(--green)">Already optimal!</div><div class="empty-sub">No better alternatives found</div></div>`
  );

  document.querySelectorAll('.rtab').forEach(b => b.classList.remove('active'));
  document.querySelector('[data-rtab="complexity"]')?.classList.add('active');
  document.querySelectorAll('.rtab-content').forEach(c => c.classList.remove('active'));
  el('rtab-complexity')?.classList.add('active');
}

/* ══════════════════════════════════════════════════════════
   APPLY OPTIMIZATION
   ══════════════════════════════════════════════════════════ */
window.applyOptimization = function (index) {
  const better = window._lastBetterMethods;
  if (!better || !better[index]) return;
  const method = better[index];
  showModal({
    title: `Apply: ${method.name}`, desc: method.description || '',
    time: method.time, space: method.space,
    onConfirm: () => {
      localStorage.setItem('dsa_before_apply', state.editor.getValue());
      localStorage.setItem('dsa_before_apply_lang', state.lang);
      if (method.fullCode) {
        state.editor.setValue(method.fullCode);
        showApplyToast(method.name);
        setTimeout(() => runAnalysis(), 600);
      } else {
        expandAndApply(method);
      }
    }
  });
};

async function expandAndApply(method) {
  if (!state.apiKey) return;
  const overlay = el('analyzingOverlay'), txtEl = el('analyzingText');
  if (overlay) overlay.style.display = 'flex';
  if (txtEl) txtEl.textContent = `Generating ${method.name} implementation…`;
  try {
    const res = await fetch(`${BACKEND}/api/expand`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        method: method.name,
        snippet: method.snippet || method.description,
        time: method.time, space: method.space,
        lang: state.lang, apiKey: state.apiKey
      })
    });
    if (res.ok) {
      const d = await res.json();
      const code = (d.code || '').replace(/```[\w]*/g, '').replace(/```/g, '').trim();
      if (code.length > 20) {
        state.editor.setValue(code);
        localStorage.setItem('dsa_last_code', code);
        showApplyToast(method.name);
        setTimeout(() => runAnalysis(), 800);
      }
    }
  } catch (e) { showApplyToast('Error: ' + e.message); }
  if (overlay) overlay.style.display = 'none';
}

function showApplyToast(name) {
  document.querySelector('.apply-toast')?.remove();
  const t = document.createElement('div'); t.className = 'apply-toast';
  t.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="width:14px;height:14px;color:#22c78e"><polyline points="20 6 9 17 4 12"/></svg>Applied: <strong>${escapeHtml(name)}</strong><button onclick="undoApply()" style="margin-left:8px;background:rgba(255,255,255,0.15);border:none;color:white;padding:2px 8px;border-radius:4px;cursor:pointer;font-size:11px;">Undo</button>`;
  document.body.appendChild(t);
  setTimeout(() => t.style.opacity = '0', 3000);
  setTimeout(() => t.remove(), 3400);
}

window.undoApply = function () {
  const prev = localStorage.getItem('dsa_before_apply');
  if (!prev) return;
  const prevLang = localStorage.getItem('dsa_before_apply_lang');
  if (prevLang && LANG_MODE[prevLang]) {
    state.lang = prevLang;
    state.editor.setOption('mode', LANG_MODE[prevLang]);
    document.querySelectorAll('.lang-pill').forEach(p => p.classList.toggle('active', p.dataset.lang === prevLang));
    localStorage.setItem('dsa_last_lang', prevLang);
  }
  state.editor.setValue(prev);
  document.querySelector('.apply-toast')?.remove();
  setTimeout(() => runAnalysis(), 400);
};

/* ══════════════════════════════════════════════════════════
   CODE CONVERSION
   ══════════════════════════════════════════════════════════ */
let _selectedConvertLang = null;

el('convertBtn').addEventListener('click', () => {
  _selectedConvertLang = null;
  el('convertConfirm').disabled = true;
  el('convertWarn').style.display = 'none';
  document.querySelectorAll('.convert-lang-btn').forEach(b => {
    b.classList.remove('selected');
    b.disabled = (b.dataset.lang === state.lang);
    b.style.opacity = b.disabled ? '0.35' : '1';
  });
  el('convertSubtitle').textContent = `Currently: ${state.lang} → select target`;
  el('convertOverlay').classList.add('open');
});
document.querySelectorAll('.convert-lang-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.disabled) return;
    document.querySelectorAll('.convert-lang-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    _selectedConvertLang = btn.dataset.lang;
    el('convertConfirm').disabled = false;
    el('convertWarn').style.display = 'flex';
  });
});
el('convertCancel').addEventListener('click', () => el('convertOverlay').classList.remove('open'));
el('convertOverlay').addEventListener('click', e => { if (e.target === el('convertOverlay')) el('convertOverlay').classList.remove('open'); });
el('convertConfirm').addEventListener('click', async () => {
  if (!_selectedConvertLang) return;
  el('convertOverlay').classList.remove('open');
  await convertCode(_selectedConvertLang);
});

async function convertCode(targetLang) {
  if (!state.apiKey) { showNoApiKey(); return; }
  const code = state.editor.getValue().trim();
  if (!code || code.length < 10) return;
  localStorage.setItem('dsa_before_apply', code);
  localStorage.setItem('dsa_before_apply_lang', state.lang);
  const overlay = el('analyzingOverlay'), txt = el('analyzingText');
  if (overlay) overlay.style.display = 'flex';
  if (txt) txt.textContent = `Converting to ${targetLang}…`;
  try {
    const res = await fetch(`${BACKEND}/api/convert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, fromLang: state.lang, toLang: targetLang, apiKey: state.apiKey })
    });
    if (res.ok) {
      const data = await res.json();
      let conv = (data.code || '').replace(/```[\w]*/g, '').replace(/```/g, '').trim();
      if (conv.length > 10) {
        state.lang = targetLang;
        const modeMap = { ...LANG_MODE, c: 'text/x-csrc', typescript: 'javascript' };
        state.editor.setOption('mode', modeMap[targetLang] || 'python');
        document.querySelectorAll('.lang-pill').forEach(p => p.classList.toggle('active', p.dataset.lang === targetLang));
        state.editor.setValue(conv);
        localStorage.setItem('dsa_last_code', conv);
        localStorage.setItem('dsa_last_lang', targetLang);
        showApplyToast(`Converted to ${targetLang}`);
        setTimeout(() => runAnalysis(), 800);
      }
    }
  } catch (e) { console.error('Convert failed:', e); }
  if (overlay) overlay.style.display = 'none';
}

/* ══════════════════════════════════════════════════════════
   HISTORY
   ══════════════════════════════════════════════════════════ */
function saveToHistory(result, code) {
  const entry = { id: Date.now(), algo: result.algorithm_name || 'Algorithm', time: result.time_complexity, space: result.space_complexity, lang: state.lang, code, result, ts: new Date().toLocaleString() };
  state.history.unshift(entry);
  if (state.history.length > 50) state.history.pop();
  localStorage.setItem('dsa_history', JSON.stringify(state.history));
}

function renderHistory() {
  const list = el('historyList'); if (!list) return;
  if (!state.history.length) {
    list.innerHTML = `<div class="empty-state" style="margin-top:4rem"><div class="empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="12 8 12 12 14 14"/><path d="M3.05 11a9 9 0 1 0 .5-4.5"/></svg></div><div class="empty-title">No history yet</div></div>`;
    return;
  }
  list.innerHTML = state.history.map(h => `
    <div class="history-item" onclick="loadFromHistory(${h.id})">
      <div class="history-info">
        <div class="history-algo">${escapeHtml(h.algo)}</div>
        <div class="history-meta">${escapeHtml(h.lang)} · ${h.ts}</div>
      </div>
      <div class="history-complexity">
        <span class="hc-badge hc-time">${escapeHtml(h.time || '?')}</span>
        <span class="hc-badge hc-space">${escapeHtml(h.space || '?')}</span>
      </div>
    </div>`).join('');
}

window.loadFromHistory = function (id) {
  const entry = state.history.find(h => h.id === id); if (!entry) return;
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('[data-tab="analyze"]').classList.add('active');
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  el('tab-analyze').classList.add('active');
  state.lang = entry.lang;
  document.querySelectorAll('.lang-pill').forEach(p => p.classList.toggle('active', p.dataset.lang === entry.lang));
  state.editor.setOption('mode', LANG_MODE[entry.lang] || 'python');
  state.editor.setValue(entry.code);
  renderResults(entry.result);
};

el('clearHistoryBtn').addEventListener('click', () => { state.history = []; localStorage.removeItem('dsa_history'); renderHistory(); });

/* ══════════════════════════════════════════════════════════
   TRACKER
   ══════════════════════════════════════════════════════════ */
function saveMistake(result) {
  const topics = Array.isArray(result.topic_tags) ? result.topic_tags : [];
  const errCnt = (result.errors || []).length;
  const existing = JSON.parse(localStorage.getItem('dsa_mistakes') || '{}');
  topics.forEach(t => { const k = t.toLowerCase().trim(); if (!k) return; if (!existing[k]) existing[k] = { analyses: 0, errors: 0 }; existing[k].analyses++; existing[k].errors += errCnt; });
  const totals = JSON.parse(localStorage.getItem('dsa_totals') || '{"analyses":0,"errors":0}');
  totals.analyses++; totals.errors += errCnt;
  localStorage.setItem('dsa_mistakes', JSON.stringify(existing));
  localStorage.setItem('dsa_totals', JSON.stringify(totals));
}

function renderTracker() {
  const mistakes = JSON.parse(localStorage.getItem('dsa_mistakes') || '{}');
  const totals = JSON.parse(localStorage.getItem('dsa_totals') || '{"analyses":0,"errors":0}');
  setText('trackerTotalAnalyses', totals.analyses);
  setText('trackerTotalErrors', totals.errors);
  const container = el('trackerTopics'); if (!container) return;
  const entries = Object.entries(mistakes).sort((a, b) => b[1].errors - a[1].errors);
  if (!entries.length) {
    container.innerHTML = `<div class="empty-state" style="margin-top:2rem"><div class="empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M18 20V10M12 20V4M6 20v-6"/></svg></div><div class="empty-title">No data yet</div><div class="empty-sub">Analyze code to start tracking</div></div>`;
    return;
  }
  const maxErr = Math.max(...entries.map(([, v]) => v.errors), 1);
  container.innerHTML = entries.map(([topic, data]) => {
    const pct = ((data.errors / maxErr) * 100).toFixed(1);
    const cls = data.errors === 0 ? 'tracker-bar-ok' : data.errors >= 3 ? 'tracker-bar-danger' : 'tracker-bar-warn';
    return `<div class="tracker-row">
      <div class="tracker-topic-label">${escapeHtml(capitalize(topic))}</div>
      <div class="tracker-bar-wrap"><div class="tracker-bar ${cls}" style="width:0" data-pct="${pct}"></div></div>
      <div class="tracker-row-stats"><span class="tracker-err-count">${data.errors} err</span><span class="tracker-ana-count">${data.analyses} run${data.analyses !== 1 ? 's' : ''}</span></div>
    </div>`;
  }).join('');
  requestAnimationFrame(() => {
    document.querySelectorAll('.tracker-bar[data-pct]').forEach(b => {
      b.style.transition = 'width 0.6s cubic-bezier(.4,0,.2,1)';
      b.style.width = b.dataset.pct + '%';
    });
  });
}

/* ══════════════════════════════════════════════════════════
   SETTINGS — API KEY  (FIXED: no longer hits backend)
   ══════════════════════════════════════════════════════════ */
window.testApiKey = async function () {
  const key = el('apiKeyInput')?.value.trim() || '';
  const fb  = el('apiKeyFeedback');
  const btn = el('testApiKey');
  if (!key || key.length < 10) {
    if (fb) { fb.textContent = 'Enter a key first.'; fb.className = 'api-key-feedback err'; }
    return;
  }
  if (fb)  { fb.textContent = 'Testing…'; fb.className = 'api-key-feedback'; }
  if (btn) btn.disabled = true;

  // Test directly against Gemini — no backend needed
  try {
    const testPrompt = 'Analyze this python code. Reply ONLY with JSON.\nCode: def f(n): return n\n{"algorithm_name":"Identity","complexity_class":"constant","time_complexity":"O(1)","time_label":"Constant","space_complexity":"O(1)","space_label":"Constant","description":"Returns n","leetcode_difficulty":"easy","difficulty_reason":"Trivial","codeforces_rating":800,"codeforces_tier":"Div. 4 (800-1199)","topic_tags":["math"],"errors":[],"hints":[],"explanation":{"what":"Returns input","how":"Direct return","when":"Always","tradeoffs":"None"},"better_methods":[]}';
    const result = await _tryModel('gemini-2.0-flash', buildPrompt('def f(n): return n  # O(1)', 'python'), key);
    if (result && result.algorithm_name) {
      state.apiKey = key;
      localStorage.setItem('dsa_api_key', key);
      if (el('apiKeyInput')) el('apiKeyInput').value = key;
      updateApiStatus(true);
      if (fb) { fb.textContent = '✔ Key works! Ready to analyze.'; fb.className = 'api-key-feedback ok'; }
    } else {
      if (fb) { fb.textContent = '✖ Unexpected response — try again'; fb.className = 'api-key-feedback err'; }
    }
  } catch (e) {
    if (e.message === 'badkey') {
      if (fb) { fb.textContent = '✖ Invalid key — get a fresh one from aistudio.google.com/apikey'; fb.className = 'api-key-feedback err'; }
      updateApiStatus(false);
    } else if (e.message === 'ratelimit') {
      // Rate limited = key IS valid, just busy
      state.apiKey = key;
      localStorage.setItem('dsa_api_key', key);
      updateApiStatus(true);
      if (fb) { fb.textContent = '✔ Key is valid (rate-limited right now — wait 30s then analyze)'; fb.className = 'api-key-feedback ok'; }
    } else if (e.message === 'network') {
      // Save it anyway — network may be flaky but key could be fine
      state.apiKey = key;
      localStorage.setItem('dsa_api_key', key);
      if (fb) { fb.textContent = '⚠ Network error during test — key saved anyway. Try analyzing.'; fb.className = 'api-key-feedback err'; }
    } else {
      // Unknown error — save key and let the user try
      state.apiKey = key;
      localStorage.setItem('dsa_api_key', key);
      if (fb) { fb.textContent = '⚠ Could not verify (' + e.message + ') — key saved, try analyzing.'; fb.className = 'api-key-feedback err'; }
    }
  }
  if (btn) btn.disabled = false;
};

/* ══════════════════════════════════════════════════════════
   UI HELPERS
   ══════════════════════════════════════════════════════════ */
function showAnalyzing(on) {
  const ov = el('analyzingOverlay'); if (ov) ov.style.display = on ? 'flex' : 'none';
  const btn = el('analyzeBtn'); if (btn) btn.disabled = on;
  const msgs = ['Analyzing your code…', 'Computing complexity…', 'Checking for errors…', 'Generating insights…', 'Almost there…'];
  if (on) { let i = 0; state.analyzingInterval = setInterval(() => setText('analyzingText', msgs[i++ % msgs.length]), 900); }
  else clearInterval(state.analyzingInterval);
}

function resetResults() {
  const emptyEl = el('complexityEmpty'), cardsEl = el('complexityCards');
  if (emptyEl) { emptyEl.style.display = 'flex'; emptyEl.innerHTML = `<div class="empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></div><div class="empty-title">Ready to analyze</div><div class="empty-sub">Paste code or pick a sample to begin</div>`; }
  if (cardsEl) cardsEl.style.display = 'none';
  ['errorsList', 'hintsList', 'explainContent', 'optimizeContent'].forEach(id => setHTML(id, ''));
  const b = el('errorBadge'); if (b) b.style.display = 'none';
}

function showQuotaError() {
  const emptyEl = el('complexityEmpty'), cardsEl = el('complexityCards');
  if (cardsEl) cardsEl.style.display = 'none';
  if (emptyEl) {
    emptyEl.style.display = 'flex';
    emptyEl.innerHTML = `
      <div class="empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="var(--amber)" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div>
      <div class="empty-title" style="color:var(--amber)">Quota exhausted</div>
      <div class="empty-sub" style="max-width:280px;text-align:center;line-height:1.7">
        All Gemini free-tier quotas used up.<br>
        <strong style="color:var(--text)">Get a fresh key in 30 seconds:</strong><br>
        <a href="https://aistudio.google.com/apikey" target="_blank" style="color:var(--blue);text-decoration:underline">aistudio.google.com/apikey</a><br><br>
        <button onclick="document.querySelector('[data-tab=settings]').click()"
          style="margin-top:4px;padding:7px 18px;background:#0e639c;color:#fff;border:none;border-radius:6px;font-size:12px;cursor:pointer;font-weight:600;">
          ⚙ Enter new key
        </button>
      </div>`;
  }
  document.querySelectorAll('.rtab').forEach(b => b.classList.remove('active'));
  document.querySelector('[data-rtab="complexity"]')?.classList.add('active');
  document.querySelectorAll('.rtab-content').forEach(c => c.classList.remove('active'));
  el('rtab-complexity')?.classList.add('active');
}

function showError(msg) {
  const emptyEl = el('complexityEmpty'), cardsEl = el('complexityCards');
  if (emptyEl) { emptyEl.style.display = 'flex'; emptyEl.innerHTML = `<div class="empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="var(--red)" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div><div class="empty-title" style="color:var(--red)">Analysis failed</div><div class="empty-sub" style="max-width:260px;text-align:center">${escapeHtml(msg)}</div>`; }
  if (cardsEl) cardsEl.style.display = 'none';
  document.querySelectorAll('.rtab').forEach(b => b.classList.remove('active'));
  document.querySelector('[data-rtab="complexity"]')?.classList.add('active');
  document.querySelectorAll('.rtab-content').forEach(c => c.classList.remove('active'));
  el('rtab-complexity')?.classList.add('active');
}

function showNoApiKey(msg) {
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('[data-tab="settings"]').classList.add('active');
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  el('tab-settings').classList.add('active');
  el('apiKeyInput')?.focus();
  const fb = el('apiKeyFeedback');
  if (fb) { fb.textContent = msg || '⚠ Add your free Gemini API key to start'; fb.className = 'api-key-feedback err'; }
}

function updateApiStatus(ok) {
  const dot = el('statusDot'), txt = el('statusText');
  if (dot) dot.className = 'status-dot' + (ok ? ' online' : ' error');
  if (txt) txt.textContent = ok ? 'API connected' : 'No API Key';
}

function escapeHtml(str) { return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function capitalize(str) { return str.replace(/\b\w/g, c => c.toUpperCase()); }

function showModal({ title, desc, time, space, onConfirm }) {
  const overlay = el('modalOverlay');
  setText('modalTitle', title || 'Apply Optimization');
  setText('modalDesc', desc || '');
  setText('modalTime', time || '—');
  setText('modalSpace', space || '—');
  overlay.classList.add('open');
  const confirmBtn = el('modalConfirm'), cancelBtn = el('modalCancel');
  const nc = confirmBtn.cloneNode(true), nca = cancelBtn.cloneNode(true);
  confirmBtn.replaceWith(nc); cancelBtn.replaceWith(nca);
  const close = () => overlay.classList.remove('open');
  nc.addEventListener('click', () => { close(); onConfirm(); });
  nca.addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  const onKey = e => { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey); } };
  document.addEventListener('keydown', onKey);
}

function getCfColorClass(r) { if (r < 1200) return 'cf-gray'; if (r < 1400) return 'cf-green'; if (r < 1600) return 'cf-teal'; if (r < 1900) return 'cf-blue'; if (r < 2100) return 'cf-purple'; if (r < 2400) return 'cf-orange'; return 'cf-red'; }
function getCfBarColor(r)   { if (r < 1200) return '#8899aa'; if (r < 1400) return '#22c78e'; if (r < 1600) return '#4ec9b0'; if (r < 1900) return '#4a9eff'; if (r < 2100) return '#a78bfa'; if (r < 2400) return '#f0a030'; return '#f05050'; }

/* ══════════════════════════════════════════════════════════
   INIT
   ══════════════════════════════════════════════════════════ */
function initEditor() {
  const textarea = el('codeEditor');
  state.editor = CodeMirror.fromTextArea(textarea, {
    mode: 'python', theme: 'one-dark', lineNumbers: true,
    autoCloseBrackets: true, matchBrackets: true, styleActiveLine: true,
    indentUnit: 4, tabSize: 4, indentWithTabs: false, lineWrapping: false,
    extraKeys: { Tab: cm => cm.execCommand('insertSoftTab') }
  });
  const savedLang = localStorage.getItem('dsa_last_lang');
  if (savedLang && LANG_MODE[savedLang]) {
    state.lang = savedLang;
    state.editor.setOption('mode', LANG_MODE[savedLang]);
    document.querySelectorAll('.lang-pill').forEach(p => p.classList.toggle('active', p.dataset.lang === savedLang));
  }
  const savedCode = localStorage.getItem('dsa_last_code');
  state.editor.setValue(savedCode || SAMPLES.bubble.python);
  setTimeout(() => state.editor.refresh(), 100);
  state.editor.on('change', () => {
    const code = state.editor.getValue();
    const lines = code.split('\n').length;
    setText('charCount', `${lines} line${lines !== 1 ? 's' : ''}`);
    localStorage.setItem('dsa_last_code', code);
    localStorage.setItem('dsa_last_lang', state.lang);
    if (state.autoAnalyze && code.trim().length > 15) {
      clearTimeout(state.debounceTimer);
      state.debounceTimer = setTimeout(() => runAnalysis(), state.debounceMs);
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initEditor();

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      const t = el(`tab-${tab}`); if (t) t.classList.add('active');
      if (tab === 'history') renderHistory();
      if (tab === 'tracker') renderTracker();
    });
  });

  document.querySelectorAll('.rtab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.rtab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.rtab-content').forEach(c => c.classList.remove('active'));
      const c = el(`rtab-${btn.dataset.rtab}`); if (c) c.classList.add('active');
    });
  });

  document.querySelectorAll('.lang-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.lang-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      state.lang = pill.dataset.lang;
      state.editor.setOption('mode', LANG_MODE[state.lang]);
      const cur = state.editor.getValue();
      for (const k of Object.keys(SAMPLES))
        for (const code of Object.values(SAMPLES[k]))
          if (code === cur) { state.editor.setValue(SAMPLES[k][state.lang] || cur); return; }
    });
  });

  document.querySelectorAll('.sample-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const s = SAMPLES[btn.dataset.sample]; if (!s) return;
      state.editor.setValue(s[state.lang] || s.python);
      clearTimeout(state.debounceTimer);
      setTimeout(() => runAnalysis(), 300);
    });
  });

  el('analyzeBtn').addEventListener('click', runAnalysis);
  el('runBtn').addEventListener('click', () => runCode());

  el('clearBtn').addEventListener('click', () => { state.editor.setValue(''); resetResults(); });
  el('copyBtn').addEventListener('click', () => {
    navigator.clipboard.writeText(state.editor.getValue());
    el('copyBtn').style.color = 'var(--green)';
    setTimeout(() => el('copyBtn').style.color = '', 1200);
  });

  el('toggleSidebar').addEventListener('click', () => el('appRoot').classList.toggle('collapsed'));

  const keyInput = el('apiKeyInput'), keyFb = el('apiKeyFeedback');
  if (state.apiKey && keyInput) keyInput.value = state.apiKey;
  updateApiStatus(Boolean(state.apiKey));

  el('saveApiKey').addEventListener('click', () => {
    const k = keyInput.value.trim();
    if (!k) { if (keyFb) { keyFb.textContent = 'Enter a key.'; keyFb.className = 'api-key-feedback err'; } return; }
    state.apiKey = k;
    localStorage.setItem('dsa_api_key', k);
    updateApiStatus(true);
    if (keyFb) { keyFb.textContent = '✓ Saved!'; keyFb.className = 'api-key-feedback ok'; }
    setTimeout(() => { if (keyFb) keyFb.textContent = ''; }, 2000);
  });

  const toggle = el('autoAnalyzeToggle');
  toggle.checked = state.autoAnalyze;
  toggle.addEventListener('change', e => {
    state.autoAnalyze = e.target.checked;
    localStorage.setItem('dsa_auto', state.autoAnalyze);
    el('autoBadge').style.opacity = state.autoAnalyze ? '1' : '0.4';
  });
  if (!state.autoAnalyze) el('autoBadge').style.opacity = '0.4';

  const dbRange = el('debounceRange'), dbVal = el('debounceVal');
  if (dbRange) { dbRange.value = state.debounceMs; if (dbVal) dbVal.textContent = state.debounceMs + 'ms'; }
  dbRange?.addEventListener('input', () => {
    state.debounceMs = parseInt(dbRange.value);
    if (dbVal) dbVal.textContent = state.debounceMs + 'ms';
    localStorage.setItem('dsa_debounce', state.debounceMs);
  });
  el('themeSelect')?.addEventListener('change', e => state.editor.setOption('theme', e.target.value));

  el('clearTrackerBtn')?.addEventListener('click', () => {
    localStorage.removeItem('dsa_mistakes'); localStorage.removeItem('dsa_totals'); renderTracker();
  });

  el('terminalClose')?.addEventListener('click', () => el('terminal').style.display = 'none');
  el('runWithInput')?.addEventListener('click', () => runCode());
  el('stdinInput')?.addEventListener('keydown', e => { if (e.key === 'Enter') runCode(); });

  // Resizable panels
  (function () {
    const resizer = el('resizer'), workspace = resizer?.parentElement;
    if (!resizer || !workspace) return;
    let dragging = false, startX = 0, startCols = [];
    const getCols = () => getComputedStyle(workspace).gridTemplateColumns.split(' ').map(v => parseFloat(v));
    resizer.addEventListener('mousedown', e => { dragging = true; startX = e.clientX; startCols = getCols(); resizer.classList.add('dragging'); document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none'; e.preventDefault(); });
    document.addEventListener('mousemove', e => { if (!dragging) return; const total = startCols[0] + startCols[2], delta = e.clientX - startX, left = Math.max(200, Math.min(startCols[0] + delta, total - 200)); workspace.style.gridTemplateColumns = `${left}px 4px ${total - left}px`; });
    document.addEventListener('mouseup', () => { if (!dragging) return; dragging = false; resizer.classList.remove('dragging'); document.body.style.cursor = ''; document.body.style.userSelect = ''; setTimeout(() => state.editor?.refresh(), 50); });
    resizer.addEventListener('dblclick', () => { workspace.style.gridTemplateColumns = '1fr 4px 1fr'; setTimeout(() => state.editor?.refresh(), 50); });
  })();
});