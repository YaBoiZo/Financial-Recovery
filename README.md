# Financial Recovery

A personal finance desktop app built with React + Electron for Canadians who want full control over their financial data — offline, private, and no subscriptions.

![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey) ![Stack](https://img.shields.io/badge/stack-React%20%2B%20Electron-blue) ![License](https://img.shields.io/badge/license-MIT-green)

---

## Features

### Dashboard
- Income, spending, and net summary tiles
- Spending by category pie chart (synced to period filter)
- Monthly income vs expenses trend chart
- Net worth trend over time
- Suspicious transaction alerts
- Period filter (All / 6 Mo / 3 Mo / individual months) in the topbar

### My Recovery
Three sub-tabs to guide your financial recovery:

- **Overview** — Debt payoff tracker, recovery score, and action plan
- **Diagnostics** — Spend Check analysis with category benchmarks, weekend vs weekday spending, dining vs grocery split, income concentration risk, flagged transactions panel
- **Goals & Savings** — Savings goals progress, emergency fund runway, debt payoff projections

### My Finances
- Full transaction ledger with search, filter by account/category/date
- Suspicious transaction badges (duplicates, fraud bursts, unusually large charges, large ATM withdrawals)
- Merchant category overrides (right-click to re-categorize any transaction)
- Recurring payment detection

### Ledger
- Per-account transaction view
- Balance reconciliation panel — compares expected vs computed balance per account and flags discrepancies

### Net Worth
- Assets vs liabilities breakdown
- Manual asset entry (real estate, vehicles, investments)
- Per-account balances with correct type labels (Chequing, Savings, Credit Card, Line of Credit, Mortgage, Vehicle Loan)
- Debt entries with proper type detection

### AI Advisor
- **Tiered model chain with automatic fallback** — every message tries each tier in order until one answers
- Free-tier frontier models supported out of the box (Google Gemini, Groq, OpenRouter), plus local Ollama
- **Auto model selection** — the app queries each provider's live catalog and picks the best model your key can reach, so it keeps working as free tiers change
- Falls back to fully offline rule-based analysis if every tier is unavailable — the advisor always answers
- Full financial context injected into every prompt (health score, DTI, net worth, account balances, savings goals)
- Chat history per session

### Tax & Income
- Income source breakdown
- Per-paycheque breakdown card
- Tax estimation tools

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| UI | React 18 + Tailwind CSS |
| Desktop | Electron 41 |
| Charts | Recharts |
| PDF parsing | pdf.js |
| OCR | Tesseract.js |
| CSV parsing | PapaParse |
| Drag & drop | dnd-kit |
| AI | Gemini / Groq / OpenRouter free tiers + Ollama (local) |
| Build | Vite 5 + electron-builder |

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [npm](https://www.npmjs.com/) v9+
- macOS, Windows, or Linux
- An API key from at least one free provider, or [Ollama](https://ollama.com/) — both optional, see [AI Advisor Setup](#ai-advisor-setup-optional)

### Install

```bash
git clone https://github.com/YaBoiZo/Financial-Recovery.git
cd Financial-Recovery
npm install
```

### Run in Development

```bash
npm run electron:dev
```

This starts Vite on `localhost:5173` and launches Electron pointing at it. Hot reload is active for UI changes.

### Run Web Only (no Electron)

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

### Build for macOS

```bash
npm run electron:build:mac
```

Output: `release/Financial Recovery-x.x.x.dmg` for both Apple Silicon (arm64) and Intel (x64).

### Build for Windows

Run this on a Windows machine:

```bash
npm run electron:build:win
```

Output: `release/Financial Recovery Setup x.x.x.exe` (NSIS installer) and a portable `.exe`. Both are 64-bit.

### Build for Linux

```bash
npm run electron:build:linux
```

Output: `.AppImage` and `.deb` in the `release/` folder.

> **Cross-platform builds**: Building a Windows `.exe` from macOS requires Wine and is not recommended. Build on the target OS for best results.

---

## AI Advisor Setup (Optional)

The advisor works with no setup at all — with nothing configured it uses built-in rule-based analysis
that runs entirely offline. Everything below is about making it smarter.

### The tier chain

Open the **AI Advisor** tab and click the status pill in the top-right to open **Friday's brain — model
tiers**. Each message walks the list top to bottom and stops at the first tier that answers, so a rate
limit, an expired key, or a provider outage degrades the advisor instead of breaking it:

| Tier | Provider | Why it's here |
|------|----------|---------------|
| Primary | **Google Gemini** | The strongest genuinely-free option. The Gemini 3.x Flash line is on the free tier with no credit card and benchmarks in frontier territory (~90% GPQA Diamond, ~78% SWE-bench Verified — above Gemini 3 Pro on the latter). |
| Fallback | **Groq** | Different vendor, different hardware, separate quota pool — so a Google quota wall doesn't take the advisor down. LPU inference is fast enough that the fallback doesn't feel like one. |
| 3rd fallback | **OpenRouter** | The widest pool of $0 models behind a single key, which makes it the best last cloud safety net. |
| 4th fallback | **Ollama** (local) | Runs on your machine. The only cloud-free tier that still gives you a real LLM. |
| Final | Built-in analysis | Deterministic, offline, always available. |

You can drag tiers into any order you like with the arrows, including putting Ollama first if you'd
rather keep everything local by default.

### Getting free keys

All three cloud providers have a real free tier with no credit card required. Grab a key, paste it into
the matching row in the tiers panel, and hit **Test** to confirm the app can see models:

| Provider | Where to get a key |
|----------|--------------------|
| Google Gemini | https://aistudio.google.com/apikey |
| Groq | https://console.groq.com/keys |
| OpenRouter | https://openrouter.ai/keys |

Keys are stored in `localStorage` on your machine and are never sent anywhere except to that provider.
You can also supply them at build time with `VITE_GEMINI_API_KEY`, `VITE_GROQ_API_KEY` and
`VITE_OPENROUTER_API_KEY` — a key typed into the app takes precedence over the environment.

### Why "Auto" is the default model

Free model catalogs churn constantly: IDs get renamed, models get promoted out of the free tier, and new
versions land every few weeks. Rather than hardcode a model name that goes stale, each tier asks the
provider what your key can actually reach and ranks the results — newer Gemini Flash versions, larger
reasoning models, and longer context windows all score higher. When a newer model appears, the app picks
it up on its own. You can still pin a specific model per tier from the dropdown if you'd rather.

### Ollama (fully local)

1. Install Ollama: https://ollama.com/download
2. Pull a model: `ollama pull qwen3:8b` (any chat model works — the app auto-selects the strongest one installed)
3. Make sure it's running (`ollama serve`)

The app talks to `http://localhost:11434`. Nothing leaves your machine on this tier.

## Importing Your Data

The app accepts:
- **CSV exports** from TD Bank (chequing, savings, credit card)
- **PDF statements** (auto-parsed or OCR-assisted)
- **Images** of statements (OCR via Tesseract)

Drag and drop files onto the import area in **My Finances**. The app auto-detects account type from the filename and content.

Supported account types: Chequing, Savings, Credit Card, Line of Credit, Mortgage, Vehicle Loan, Investment, Rental Income.

> **Note:** Your financial data is stored locally in `localStorage` and never leaves your machine.

---

## Project Structure

```
Financial-Recovery/
├── electron/
│   └── main.cjs          # Electron main process
├── electron/
│   └── preload.cjs       # Renderer bridge for the AI provider relay
├── src/
│   ├── App.jsx            # Root React component + state
│   ├── components/
│   │   └── BrainSettings.jsx  # Model tier / API key panel
│   ├── utils/
│   │   ├── aiProviders.js     # Provider registry, model discovery + ranking
│   │   ├── aiClient.js        # Tiered fallback cascade
│   │   └── localAdvisor.js    # Offline rule-based advisor
│   ├── main.jsx           # React entry point + error boundary
│   └── index.css          # Global styles + Tailwind
├── public/
├── vite.config.js
├── tailwind.config.js
└── package.json
```

---

## Privacy

All of your financial data — transactions, balances, debts, goals — is stored locally in your browser's
`localStorage`. It is never uploaded, synced, or shared, and the app has no backend.

**The one exception is the AI Advisor's cloud tiers.** If you add a Gemini, Groq, or OpenRouter API key,
the advisor sends your financial summary (health score, DTI, net worth, account balances, income,
spending by category, debts, savings goals) to that provider so it can answer with your real numbers.
Free tiers commonly reserve the right to train on what you send them, so treat this as a deliberate
trade of privacy for a much stronger model.

If that trade isn't one you want:

- **Save no cloud keys.** This is the default. With no keys configured the cloud tiers are skipped
  entirely and nothing leaves your device.
- **Put Ollama first** in the tiers panel, or delete the cloud tiers' keys. Ollama runs on your machine,
  so your data never touches the internet.
- **The built-in rule-based analysis** is always available and is fully offline.

The tiers panel labels which tiers are local, and the advisor header tells you whether the model that
answered ran on your device or in the cloud.
