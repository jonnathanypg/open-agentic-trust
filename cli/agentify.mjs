#!/usr/bin/env node
/**
 * AWTI Universal CLI Agentifier (MIT, Zero Dependencies, Node 18+)
 * Usage: node cli/agentify.mjs https://your-site.com [awti-api-origin]
 * Works on any HTML/CSS/JS, Vite, React, Next.js, Astro, PHP, or Python project.
 */
import fs from 'node:fs';
import path from 'node:path';

const targetUrl = process.argv[2];
const FALLBACK_ORIGIN = 'https://open-agentic-trust.yosue-jpg.workers.dev';
const apiOrigin = (process.argv[3] || 'https://openagentictrust.xyz').replace(/\/+$/, '');

if (!targetUrl) {
  console.error('Usage: node cli/agentify.mjs <https://your-website.com>');
  process.exit(1);
}

const candidates = ['public', 'public_html', 'static', 'www', 'dist', '.'];
const webRoot = candidates.find((d) => fs.existsSync(d) && fs.statSync(d).isDirectory()) || '.';

console.log(`[AWTI] Crawling & generating ECDSA-signed Open Agentic Web bundle for ${targetUrl}...`);
let res;
try {
  res = await fetch(`${apiOrigin}/api/agentify?url=${encodeURIComponent(targetUrl)}`);
} catch {
  res = await fetch(`${FALLBACK_ORIGIN}/api/agentify?url=${encodeURIComponent(targetUrl)}`);
}
if (!res.ok) {
  console.error(`[AWTI] Error (${res.status}):`, await res.text());
  process.exit(1);
}

const bundle = await res.json();
for (const [relPath, content] of Object.entries(bundle.files)) {
  const fullPath = path.join(webRoot, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, String(content));
  console.log(`  ✓ Wrote ${fullPath}`);
}

console.log(`[AWTI] Complete! 100/100 A+ ECDSA Fingerprint: ${bundle.fingerprint}`);
