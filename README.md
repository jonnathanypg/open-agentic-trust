# AWTI — AgenticWeb Trust & Inspector (`openagentictrust.xyz`)

**The Lighthouse + Red-Team + 1-Click Auto-Hardener + Zero-Leak Privacy Proxy for the Open Agentic Web.**

- **Live Application:** [https://openagentictrust.xyz](https://openagentictrust.xyz)
- **Public Manifest:** [https://openagentictrust.xyz/agent-manifest.json](https://openagentictrust.xyz/agent-manifest.json)
- **Drop-In Trust SDK:** [https://openagentictrust.xyz/sdk/open-agentic-trust.js](https://openagentictrust.xyz/sdk/open-agentic-trust.js)

Built for the **Open Agentic Web Challenge** (Cognizant AI Lab, MIT Media Lab NANDA, Mozilla Otari, AWS).  
100% Open Source (**MIT License**) · Client-Side Browser Runtime · Zero Vendor Lock-In.

---

## Core Capabilities

1. **Lighthouse-Style 16-Metric Site Inspector**: Paste any Open Agentic Website URL to evaluate 4 real-time sub-scores (**Spec Conformance**, **Security & Safety**, **Performance & Edge Latency**, and **Cryptographic Identity**) with actionable PageSpeed-style `How to fix` guidance.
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
