# 🛡️ JPass Studio

> **Intelligent Password Strength Analyzer & Dynamic Strengthener Studio**  
> Client-Side Cryptographic Intelligence • Local-Only Data Storage

---

## 🌟 Overview

**JPass Studio** is an interactive, real-time cyber-security application engineered to evaluate password strength using information-theoretic entropy calculations ($H = -\sum p_i \log_2 p_i$ and $E = L \log_2 R$), model brute-force resistance across multiple real-world attack vectors, and dynamically mutate weak passwords into breach-resistant credentials without sacrificing human memorability.

---

## 🚀 Key Features

### 1. 🔍 Real-Time Cryptographic Password Analysis
- **Dynamic Score Ring Gauge:** Instant visual feedback (0–100%) transitioning through color states (Crimson $\rightarrow$ Amber $\rightarrow$ Emerald $\rightarrow$ Cyber Violet).
- **Shannon & Pool Entropy Calculation:** Accurate bits of entropy computed from active character spaces (lowercase, uppercase, numbers, symbols, spaces) adjusted for sequential penalties.
- **Vulnerability & Heuristic Detection:**
  - Common breached password matching (e.g., `123456`, `password`, `admin`).
  - Consecutive character repeat detector (`aaaaa`, `11111`).
  - Spatial keyboard walk sequence detector (`qwerty`, `asdfgh`, `123456`).
  - Real-time policy checklist with instantaneous pass/fail status indicators.
- **Character Distribution Bar:** Live breakdown of lowercase, uppercase, numerical, and special symbol proportions.

### 2. ⏱️ Multi-Vector Crack Time Estimator
Estimates the time required to crack the entered password across four realistic scenarios:
- **Online Throttled:** 100 guesses/sec (standard web form with rate limiting / captcha).
- **Fast Online:** 10,000 guesses/sec (unthrottled cloud service API).
- **Offline GPU Rig:** 100 Billion guesses/sec (Hashcat cluster running NTLM / MD5).
- **Nation-State / Quantum Cluster:** 10 Trillion guesses/sec (supercomputer / botnet array).

### 3. ⚡ Dynamic Strengthener Studio
Choose among 4 hardening strategies with instantaneous side-by-side entropy diffs:
1. **Smart Harden:** Preserves phonetic flow while weaving unpredictable high-entropy symbol dividers, correcting casing distribution, and injecting cryptographic salt.
2. **XKCD Diceware Passphrase:** Chains 4 memorable, vivid words with customizable delimiters and numbers (`Falcon-Glacier-Rocket-Titan99!`).
3. **Leet & Mask Fusion:** Applies non-deterministic character mutations, boundary brackets, and cryptographic salts to foil dictionary attack masks.
4. **Cryptographic Aegis:** 24-character cryptographic token generated using the Web Crypto API (`crypto.getRandomValues`).
- **One-Click Apply & Copy:** Instantly apply strengthened credentials back into the analyzer or copy them directly to your clipboard.

### 4. 🎯 Live Attack & Crack Simulator
- Interactive simulation showing how an attacker’s permutation trial counter tears through weak passwords in seconds, while fortified passwords demonstrate exponential resistance.

### 5. ⚙️ Custom Generator Studio
- Adjustable length slider (8 to 64 characters).
- Granular toggles for Uppercase, Lowercase, Digits, and Symbols.
- Ambiguous character exclusion option (`0`, `O`, `1`, `l`, `I`).

### 6. 🔒 Local-Only Privacy Guarantee
- All analysis calculations still run in your browser. Nothing is ever sent to an external service.
- The optional local Python API (bound to `127.0.0.1` only) persists data in `jpass.db` on this machine:
  - **Analysis history** stores masked previews and metrics — never plaintext passwords.
  - **Vault entries** are encrypted in the browser with AES-256-GCM using a key derived from your passphrase (PBKDF2-SHA256). Only ciphertext reaches the database.
  - The **breach dictionary** is seeded into SQLite and loaded by the analyzer at boot.

---

## 🗄️ Local Database

`jpass.db` is created automatically by `run.py` (or manually with `python database.py`). It contains:

| Table | Contents |
|-------|----------|
| `analysis_history` | Timestamp, masked password, score, entropy, crack times, policy flags, character counts |
| `saved_passwords` | Title, AES-GCM IV + ciphertext, score/label/length metadata |
| `vault_meta` | PBKDF2 salt, iteration count, encrypted passphrase verifier |
| `breached_passwords` | Common breached passwords (seeded from the analyzer's built-in list) |
| `keyboard_sequences` | Keyboard-walk patterns (seeded from the analyzer's built-in list) |

The Python server exposes a small JSON API, all on `127.0.0.1:8080`:

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/api/health` | Server/database status |
| `GET` | `/api/stats` | Record counts |
| `GET` | `/api/dictionary` | Breached passwords + keyboard sequences |
| `POST` | `/api/dictionary` | Add `{ "kind": "breached" | "sequence", "value": "..." }` |
| `POST` | `/api/analysis` | Store one analysis record |
| `GET` | `/api/analysis?limit=50` | Recent history |
| `DELETE` | `/api/analysis?id=1` | Delete one record (omit `id` to clear all) |
| `GET` | `/api/vault/meta` | Vault KDF parameters |
| `POST` | `/api/vault/meta` | Initialize vault once (salt, iterations, verifier) |
| `GET` | `/api/vault/items` | Encrypted vault entries |
| `POST` | `/api/vault/items` | Store an encrypted entry |
| `DELETE` | `/api/vault/items?id=1` | Delete one entry (omit `id` to empty vault) |

`server.py` only serves `index.html`, `styles.css`, `app.js`, and `db.js` — the database file and Python sources are never exposed over HTTP.

---

## 💻 Quick Start

### Option 1: Run with Python (Recommended - enables the database)
From PowerShell or Command Prompt:

```powershell
cd C:\Users\ahire\OneDrive\Desktop\password-strength-analyzer
python run.py
```
This creates/initializes `jpass.db`, starts a local server at `http://127.0.0.1:8080`, and opens your default browser. The **History & Vault** tab becomes active.

### Option 2: Open Directly in Browser
You can double-click `index.html` — the analyzer, simulator, and generator work fully offline with built-in dictionary lists. The local database features are disabled in this mode and the UI says so.
```powershell
Start-Process "C:\Users\ahire\OneDrive\Desktop\password-strength-analyzer\index.html"
```

---

## 📁 Directory Structure
```
password-strength-analyzer/
├── index.html       # Single-page UI with dynamic dashboard & tabs
├── styles.css       # Cyberpunk/obsidian dark mode theme & animations
├── app.js           # Password analysis engine, calculators, and strengthener
├── db.js            # Browser adapter for the local JSON API
├── database.py      # SQLite schema, seed data, and query helpers
├── server.py        # Local HTTP server + REST API (127.0.0.1 only)
├── run.py           # Launcher: initialize DB, start server, open browser
├── jpass.db         # SQLite database (created on first run)
└── README.md        # Documentation and security guide
```
