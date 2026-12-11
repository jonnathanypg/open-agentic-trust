# AWTI — AgenticWeb Trust & Inspector

**The Lighthouse + SSL Labs + Client-Side Privacy Shield for the Open Agentic Web.**

Built for the **Open Agentic Web Challenge** (Cognizant AI Lab, MIT Media Lab NANDA, Mozilla Otari, AWS).  
100% Open Source (**MIT License**) · 100% Client-Side Browser Runtime · Zero Backend Required.

---

## What It Does

1. **Open Agentic Web Site Inspector & Spec Validator**: Paste any Open Agentic Website URL to validate its `agent-manifest.json`, `.network.json`, `links.json`, CORS headers, static prompt-injection posture, and ECDSA P-256 cryptographic signature — producing a deterministic **Trust Score (0–100)**.
2. **Live Multi-Agent Topology Visualizer**: Renders an interactive graph of the site's agent network, front-end orchestrator, declared MCP tools, and peer discovery links (`links.json`).
3. **Browser-Native 4-Agent Network (`awti-trust-network`)**: Runs 100% in the browser via `/runtime/engine.js` & `/runtime/runner.js` with **Mozilla Otari** (recommended), OpenRouter, OpenAI, Groq, Ollama Local, or **Deterministic Offline Mode** (no API key required).
4. **Client-Side PII Shield & Verifiable SHA-256 Audit Receipts**: Redacts emails, phone numbers, credit cards, JWTs, and API keys locally before any prompt leaves the browser, and seals every exchange into an exportable, tamper-evident SHA-256 hash-chain.
5. **Reusable Open-Source SDK (`/sdk/open-agentic-trust.js`)**: A zero-dependency ES module any developer can drop into their Open Agentic Website in 3 lines.

---

## Spec Compliance (`cognizant-ai-labs/agentic-web`)

- `/agent-manifest.json` — Public site manifest declaring networks, browser runtime, BYOK/Otari inference, and security policies.
- `/networks/awti-trust.network.json` — Declarative 4-agent network (`spec_auditor`, `trust_verifier`, `privacy_guard`, `peer_negotiator`).
- `/links.json` — Peer discovery map.
- `/agent-mcp.json` — Browser MCP tool declarations.
- `/runtime/engine.js` & `/runtime/runner.js` — Client-side browser execution engine.

---

## Quick Start

```bash
npm install
npm test
npm run dev
```

Build for static deployment (Cloudflare Pages, Vercel, or GitHub Pages):

```bash
npm run build
```

Both `vercel.json` and `public/_headers` (Cloudflare Pages) are pre-configured with `Access-Control-Allow-Origin: *` for all `.json` and `/runtime/*` assets.

---

## Using the Reusable SDK (`open-agentic-trust.js`)

```js
import {
  maskPII,
  generateIdentity,
  signManifest,
  verifyManifest,
  AuditChain
} from '/sdk/open-agentic-trust.js';

const { masked } = maskPII('Email me at alice@example.com with key sk-proj-1234567890abcdef');
const chain = new AuditChain();
await chain.append('front_agent', 'outbound_call', { masked });
const verification = await chain.verify(); // { valid: true, length: 1 }
```
