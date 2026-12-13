# AWTI — AgenticWeb Trust & Inspector (`openagentictrust.xyz`)

**The 16-Metric Trust Auditor + Red-Team Simulator + 1-Click Auto-Hardener + Zero-Leak Privacy Proxy for the Open Agentic Web.**

- **Live Application:** [https://openagentictrust.xyz](https://openagentictrust.xyz)
- **Public Manifest:** [https://openagentictrust.xyz/agent-manifest.json](https://openagentictrust.xyz/agent-manifest.json)
- **Drop-In Trust SDK:** [https://openagentictrust.xyz/sdk/open-agentic-trust.js](https://openagentictrust.xyz/sdk/open-agentic-trust.js)

Built for the **Open Agentic Web Challenge** (Cognizant AI Lab, MIT Media Lab NANDA, Mozilla Otari, AWS).  
100% Open Source (**MIT License**) · Client-Side Browser Runtime · Zero Vendor Lock-In.  
Developed by **Jonnathan Peña** ([@jonnathanypg](https://github.com/jonnathanypg)) · Infrastructure & free community access sponsored by **[Fundación Underlife](https://fundacionunderlife.org)**.

### Watch the 2-Minute Live Demo

[![Watch AWTI Open Agentic Trust Live Demo](https://img.youtube.com/vi/WRdMh1-cVWs/maxresdefault.jpg)](https://youtu.be/WRdMh1-cVWs)

> Click the thumbnail above to watch **AWTI (`openagentictrust.xyz`)** live in the browser: 16-metric auditing, Zero-Key Red-Team simulation, 1-Click Auto-Hardener, Private Proxy Chat with PII Shield, and 1-Line AI Site Agentifier.

---

## Quick Start: Agentify Any Website in 1 Command (Zero Accounts)

You don't even need to open the web UI or create an account. Run this single command in your project directory or directly on your VPS/server — just replace `https://your-domain.com` with your own website URL:

```bash
curl -fsSL "https://openagentictrust.xyz/api/install?url=https://your-domain.com" | sh
```

### What This Command Does Automatically
1. **Crawls & Discovers Your Site:** Reads your public pages, metadata, and legal routes to synthesize an official agent persona (`llms.txt` + `agent-mcp.json` + `networks/site.network.json`).
2. **Signs with ECDSA P-256 Cryptography:** Generates a tamper-proof `agent-manifest.json` with a Web Crypto ECDSA P-256 signature, `peer_policy: closed`, and anti-prompt-injection / PII guardrails.
3. **Auto-Detects Your Stack & Web Root:** Works across **HTML/CSS/JS, React, Next.js, Vite, WordPress/PHP, Python (Django/FastAPI/Flask), Go, Rust, Docker/Alpine, AWS, Azure, GCP, Alibaba Cloud, Hostinger, Vercel, and Cloudflare Pages**.
4. **Zero-Downtime Server Wiring:**
   - **Nginx VPS (Contabo, DigitalOcean, EC2, etc.):** Automatically publishes the static bundle to `/var/www/awti-agentic/<domain>`, wires the matching `server_name` virtual host with CORS & Edge Cache, validates with `nginx -t` (with automatic rollback on error), and reloads Nginx immediately — **no app rebuild required**.
   - **Apache / LiteSpeed / Hostinger:** Automatically appends CORS & Edge Cache rules to `.htaccess` and syncs Hostinger Node.js/Next.js standalone builds.
   - **Next.js / Vercel:** Automatically patches `next.config.*` / `vercel.json` headers.
5. **Verify Live:** Open [https://openagentictrust.xyz](https://openagentictrust.xyz), paste `https://your-domain.com`, and click **Audit Site** to verify your **100/100 (A+)** Trust Score and **100% (5/5 blocked)** Red-Team resilience.

---

## Core Capabilities

1. **16-Metric Agentic Trust & Spec Inspector**: Paste any Open Agentic Website URL to evaluate 4 real-time sub-scores (**Spec Conformance**, **Security & Safety**, **Performance & Edge Latency**, and **Cryptographic Identity**) with actionable `How to fix` remediation guidance.
2. **Zero-Key Adversarial Red-Team Simulator & Multi-Hop Supply-Chain Crawler**: Stress-tests any `.network.json` and `agent-manifest.json` against 5 real attack vectors (Indirect Prompt-Override, BYOK Key Exfiltration, Unauthorized Peer Dispatch, Recursive Delegation Loops, and Manifest Tampering) and audits linked external peers.
3. **1-Click Auto-Hardener (`Before → 100/100 A+`)**: Automatically patches missing `peer_policy`, injects anti-injection & PII guardrails, signs `agent-manifest.json` with **Web Crypto ECDSA P-256**, and exports ready-to-deploy files.
4. **Zero-Leak Private Proxy Chat & SHA-256 Audit Receipts**: Chat either with the **AWTI 4-Agent Security Auditor** or simulate a private conversation with **any audited site's discovered agent persona** behind a client-side PII Firewall (zero data sent to the remote site; every turn sealed into a downloadable SHA-256 hash-chain receipt). Supports **Mozilla Otari** (recommended), OpenRouter, OpenAI, Groq, Ollama Local, plus 7 free built-in demo turns/day.
5. **Zero-Account 1-Line Universal Site Agentifier**: Turn any website on any cloud or stack (HTML/CSS/JS, React, Next.js, Vite, WordPress/PHP, Python Flask/FastAPI/Django, AWS, GCP, Azure, Alibaba Cloud, Hostinger, Docker/Alpine) into a **100/100 (A+)** Open Agentic Website + `llms.txt` (ChatGPT / Claude / Gemini ready) in one command:

```bash
curl -fsSL "https://openagentictrust.xyz/api/install?url=https%3A%2F%2Fyour-website.com" | sh
```

---

## Using the Zero-Dependency Trust SDK (`open-agentic-trust.js`)

```js
import {
  maskPII,
  generateIdentity,
  signManifest,
  verifyManifest,
  AuditChain
} from 'https://openagentictrust.xyz/sdk/open-agentic-trust.js';

const { masked } = maskPII('Email me at alice@example.com with key sk-proj-1234567890abcdef');
const chain = new AuditChain();
await chain.append('front_agent', 'outbound_call', { masked });
const verification = await chain.verify(); // { valid: true, length: 1 }
```

---

## Spec Compliance (`cognizant-ai-labs/agentic-web`)

- `/agent-manifest.json` — ECDSA P-256 signed site manifest declaring networks, browser runtime, BYOK/Mozilla Otari inference, and security policies.
- `/networks/awti-trust.network.json` — Declarative 4-agent network (`spec_auditor`, `trust_verifier`, `privacy_guard`, `peer_negotiator`).
- `/links.json` — Peer discovery map.
- `/agent-mcp.json` — Browser MCP tool declarations.
- `/runtime/engine.js` & `/runtime/runner.js` — Client-side browser execution engine.

---

## Local Development & Verification

```bash
npm install
npm test
npm run dev
npm run build
```

---

## Author, License & Open-Source Sponsorship

- **Author:** **Jonnathan Peña** ([GitHub](https://github.com/jonnathanypg) · [LinkedIn](https://www.linkedin.com/in/jonnathanypg/))
- **Sponsored By:** **[Fundación Underlife](https://fundacionunderlife.org)** — funding the global edge infrastructure, domain, and free AI inference quota so developers everywhere can audit, harden, and agentify their websites at zero cost.
- **License:** [MIT License](./LICENSE) — free to use, fork, self-host, and integrate into any open-source or commercial project.
