# Contributing to AWTI (Open Agentic Trust)

Thank you for helping build open-source trust and privacy infrastructure for the **Open Agentic Web**!

## Development Setup

```bash
npm install
npm test
npm run dev
```

## Guidelines
- Keep the standalone SDK (`sdk/open-agentic-trust.js`) **zero-dependency** and 100% Web-standard (Web Crypto API + Fetch + ES Modules).
- Ensure `npm test` and `npm run build` pass with zero TypeScript errors before opening a Pull Request.
- Maintain compliance with the `cognizant-ai-labs/agentic-web` specification (`public/agent-manifest.json`, `public/networks/*.network.json`, `public/links.json`, `public/runtime/`).
