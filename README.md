# 🧠 DSA Analyzer — AI-Powered Code Analysis Tool

> Analyze your Data Structures & Algorithms code instantly with AI. Get time/space complexity, error detection, hints, optimizations, and difficulty ratings — all in one sleek interface.

---

## ✨ Features

- 🔍 **AI Code Analysis** — Time & space complexity, algorithm identification, and explanation
- 🐛 **Error Detection** — Line-by-line error and warning detection with fix suggestions
- 💡 **Smart Hints** — Tips, warnings, and best practice suggestions
- ⚡ **Optimization Suggestions** — Better algorithms with complexity comparisons
- 📝 **Explain Mode** — Plain-English explanation of what your code does
- ▶️ **Live Code Runner** — Run Python, JavaScript, Java, and C++ directly in the browser
- 🏆 **Difficulty Rating** — LeetCode difficulty + Codeforces rating prediction
- 📊 **History** — Browse all your past analyses
- 🐾 **Mistake Tracker** — Track weak topics and improve over time
- 🔑 **Multi-Provider AI** — Supports Groq (free), Grok (xAI), and Gemini (Google)

---

## 🛠️ Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | HTML, CSS, Vanilla JavaScript |
| Backend | Node.js, Express |
| AI Providers | Groq (LLaMA), Grok (xAI), Gemini (Google) |
| Code Execution | `child_process` (Python, Node, g++, javac) |

---

## 📁 Project Structure

```
dsa-analyzer/
├── backend/
│   ├── server.js       # Express API server
│   ├── package.json
│   └── .env            # API keys (not uploaded to GitHub)
├── frontend/
│   ├── index.html      # Main UI
│   ├── app.js          # Frontend logic
│   └── style.css       # Styling
├── .gitignore
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) v18+
- [Python](https://www.python.org/) (to run Python code)
- [g++](https://winlibs.com/) (to run C++ code — add to PATH)
- [Java JDK](https://adoptium.net/) (to run Java code)

### 1. Clone the repository
```bash
git clone https://github.com/Mishi-Jha/dsa-analyzer.git
cd dsa-analyzer
```

### 2. Install backend dependencies
```bash
cd backend
npm install
```

### 3. Set up your API key

Create a `.env` file inside the `backend/` folder:

```env
# Choose ONE of the following (all have free tiers):

GROQ_API_KEY=gsk_your_key_here       # Free — console.groq.com
GROK_API_KEY=xai-your_key_here       # xAI — console.x.ai
GEMINI_API_KEY=AIza_your_key_here    # Google — aistudio.google.com/apikey
```

### 4. Start the backend server
```bash
cd backend
node server.js
```

### 5. Open the app
Visit **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## 🔑 Getting a Free API Key

| Provider | Free Tier | Link |
|----------|-----------|------|
| **Groq** ✅ Recommended | Yes — LLaMA 3.3 70B | [console.groq.com](https://console.groq.com) |
| **Gemini** | Yes — Gemini 1.5 Flash | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| **Grok (xAI)** | Limited | [console.x.ai](https://console.x.ai) |

> You can also paste your API key directly in the app via **⚙ Settings** without editing `.env`.

---

## 🧪 Supported Languages

| Language | Run | Analyze |
|----------|-----|---------|
| Python | ✅ | ✅ |
| JavaScript | ✅ | ✅ |
| Java | ✅ | ✅ |
| C++ | ✅ | ✅ |

> **Note:** C++ requires `g++` installed and added to PATH. Java requires JDK installed.

---

## 📸 Screenshots

> _Add your screenshots here_

---

## 🤝 Contributing

Pull requests are welcome! For major changes, please open an issue first.

---

## 📄 License

[MIT](LICENSE)

---

## 👩‍💻 Author

Made with ❤️ by [Mishi Jha](https://github.com/Mishi-Jha)
