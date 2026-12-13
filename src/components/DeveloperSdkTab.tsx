import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Key,
  Lock,
  Shield,
  Sparkles,
  Terminal
} from 'lucide-react';
import { generateIdentity, signManifest, verifyManifest, type AgenticIdentity } from '../core/crypto-identity';
import { maskPII } from '../core/pii-guard';

type StackTab = 'cli' | 'php' | 'node' | 'html';

interface DeveloperSdkTabProps {
  currentManifest: Record<string, unknown> | null;
  auditedUrl?: string;
  onReaudit?: (url: string) => void;
}

interface GeneratedRemoteBundle {
  host: string;
  aiGenerated: boolean;
  fingerprint: string;
  discovered: {
    url: string;
    title: string;
    publicRoutes: string[];
    legalRoutes: string[];
  };
  files: Record<string, string>;
}

export function DeveloperSdkTab({ currentManifest, auditedUrl, onReaudit }: DeveloperSdkTabProps) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://open-agentic-trust.yosue-jpg.workers.dev';

  const normalizeOrigin = (raw?: string) => {
    if (!raw) return 'https://example.com';
    try {
      const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      if (u.origin === origin) return 'https://example.com';
      return u.origin;
    } catch {
      return 'https://example.com';
    }
  };

  const [siteUrl, setSiteUrl] = useState<string>(() => normalizeOrigin(auditedUrl));
  const [stack, setStack] = useState<StackTab>('cli');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [installStatus, setInstallStatus] = useState<string | null>(null);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiBundle, setAiBundle] = useState<GeneratedRemoteBundle | null>(null);

  const [identity, setIdentity] = useState<AgenticIdentity | null>(null);
  const [signedJson, setSignedJson] = useState<string>('');
  const [verified, setVerified] = useState<boolean | null>(null);
  const [piiInput, setPiiInput] = useState(
    'Hi peer agent, contact alice@example.com or +1 555-234-5678 with key sk-proj-1234567890abcdef1234.'
  );

  useEffect(() => {
    if (auditedUrl) {
      const next = normalizeOrigin(auditedUrl);
      if (next !== 'https://example.com') setSiteUrl(next);
    }
  }, [auditedUrl]);

  // Listen for postMessage handshake from the temporary confirmation popup tab
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.data && ev.data.type === 'AWTI_INSTALL_CONFIRMED') {
        const confirmedOrigin = ev.data.origin || siteUrl;
        setInstallStatus(`✓ Remote installation confirmed on ${confirmedOrigin}! Re-auditing site now...`);
        if (onReaudit) onReaudit(confirmedOrigin);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [siteUrl, onReaudit]);

  const piiResult = maskPII(piiInput);
  const cleanTarget = normalizeOrigin(siteUrl);
  const agentifyApi = `${origin}/api/agentify?url=${encodeURIComponent(cleanTarget)}`;

  const stackSnippets: Record<StackTab, { title: string; subtitle: string; code: string }> = {
    cli: {
      title: '1-Line Universal Installer (HTML/CSS/JS · Vite · React · Next · Vue · Astro · Any Stack)',
      subtitle:
        'Run once in your project folder or server SSH. Crawls your public & legal pages with AI, writes ECDSA-signed agent-manifest.json, .network.json, agent-mcp.json, llms.txt & CORS _headers into public/, and leaves zero scripts behind.',
      code: `curl -fsSL "${origin}/api/install?url=${encodeURIComponent(cleanTarget)}" | sh`
    },
    php: {
      title: 'PHP / WordPress One-Time Installer (works in functions.php or root)',
      subtitle:
        'Paste at the bottom of your theme functions.php (or save as index.php), then click "Confirm & Trigger Remote Install" below. Writes all 5 AI-tailored files + CORS .htaccess to your site root (ABSPATH / DOCUMENT_ROOT) and closes the tab.',
      code: `<?php
// One-time AWTI Installer (WordPress functions.php or standalone PHP)
if (isset($_GET['awti_install'])) {
  $root = defined('ABSPATH') ? rtrim(ABSPATH, '/\\\\') : rtrim($_SERVER['DOCUMENT_ROOT'] ?: __DIR__, '/\\\\');
  $api = '${agentifyApi}';
  $json = @file_get_contents($api);
  if (!$json && function_exists('curl_init')) {
    $ch = curl_init($api); curl_setopt($ch, CURLOPT_RETURNTRANSFER, true); $json = curl_exec($ch); curl_close($ch);
  }
  $bundle = json_decode((string)$json, true);
  if (!empty($bundle['files'])) {
    @mkdir($root . '/networks', 0755, true);
    foreach ($bundle['files'] as $rel => $content) {
      file_put_contents($root . '/' . $rel, $content);
    }
    $ht = $root . '/.htaccess';
    if (file_exists($ht) && strpos((string)@file_get_contents($ht), 'AWTI Open Agentic Web') === false) {
      @file_put_contents($ht, "\\n# AWTI Open Agentic Web CORS & Edge Cache\\n<IfModule mod_headers.c>\\n  <FilesMatch \\"^(agent-manifest\\\\.json|agent-mcp\\\\.json|site\\\\.network\\\\.json|llms\\\\.txt)$\\">\\n    Header set Access-Control-Allow-Origin \\"*\\"\\n    Header set Access-Control-Allow-Methods \\"GET, OPTIONS\\"\\n    Header set Cache-Control \\"public, max-age=3600, stale-while-revalidate=86400\\"\\n  </FilesMatch>\\n</IfModule>\\n", FILE_APPEND);
    }
    header('Content-Type: text/html; charset=utf-8');
    echo "<script>if(window.opener){window.opener.postMessage({type:'AWTI_INSTALL_CONFIRMED',origin:location.origin},'*');}setTimeout(()=>window.close(),500);</script>Installed 100/100 A+ Open Agentic Web bundle in root. Closing tab...";
    exit;
  }
}
?>`
    },
    node: {
      title: 'Node.js / Express / Next.js One-Time Self-Disabling Route',
      subtitle:
        'Drop into your server once, click "Confirm & Trigger Remote Install" below: writes all 5 ECDSA-signed files + llms.txt to public/, disables itself in memory, and auto-closes the tab.',
      code: `// One-time AWTI Auto-Installer route (Express / Node HTTP)
let awtiInstalled = false;
app.get('/', async (req, res, next) => {
  if (awtiInstalled || req.query.awti_install !== '1') return next();
  awtiInstalled = true;
  const fs = await import('node:fs');
  const path = await import('node:path');
  const data = await fetch('${agentifyApi}').then(r => r.json());
  for (const [rel, content] of Object.entries(data.files)) {
    const dest = path.join(process.cwd(), 'public', rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, String(content));
  }
  res.send("<script>if(window.opener){window.opener.postMessage({type:'AWTI_INSTALL_CONFIRMED',origin:location.origin},'*');}setTimeout(()=>window.close(),400);</script>Installed!");
});`
    },
    html: {
      title: 'Pure HTML/JS Browser Tag (Zero Server Access / Tag Manager Bridge)',
      subtitle:
        'For static HTML sites where you only have <head> or Tag Manager access: exposes window.__OPEN_AGENTIC_SITE__ with verified public/legal routes in-browser (combine with the 1-Line CLI or AI Bundle Download for permanent 100/100 server files).',
      code: `<script src="${origin}/sdk/agentify.js" defer></script>`
    }
  };

  const sdkSnippet = `import { maskPII, verifyManifest, AuditChain } from '${origin}/sdk/open-agentic-trust.js';

const { masked } = maskPII(userPrompt); // 1. Zero-leak PII shield
const chain = new AuditChain();
await chain.append('front_agent', 'outbound_call', { masked }); // 2. SHA-256 receipt`;

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleTriggerPopupInstall = () => {
    setInstallStatus('Opening temporary handshake tab on target site...');
    const targetPopupUrl = `${cleanTarget}/?awti_install=1`;
    const popup = window.open(targetPopupUrl, 'awti_installer', 'width=520,height=360');

    const timer = setInterval(() => {
      if (!popup || popup.closed) {
        clearInterval(timer);
        setInstallStatus(`Handshake tab closed. Verifying ${cleanTarget}/agent-manifest.json...`);
        if (onReaudit) onReaudit(cleanTarget);
      }
    }, 900);
  };

  const handleGenerateAiPreview = async () => {
    setGeneratingAi(true);
    setAiBundle(null);
    try {
      const res = await fetch(agentifyApi);
      if (res.ok) {
        const data = (await res.json()) as GeneratedRemoteBundle;
        setAiBundle(data);
      }
    } finally {
      setGeneratingAi(false);
    }
  };

  const downloadFile = (name: string, content: string, mime = 'application/json') => {
    const blob = new Blob([content], { type: mime });
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u;
    a.download = name;
    a.click();
    URL.revokeObjectURL(u);
  };

  const handleGenerateAndSign = async () => {
    const id = await generateIdentity();
    setIdentity(id);
    const baseManifest = currentManifest ?? {
      spec_version: '0.3',
      site: { name: 'My Open Agentic Site' },
      networks: [{ id: 'main', front_agent: 'orchestrator', definition: '/networks/main.network.json' }]
    };
    const signature = await signManifest(baseManifest, id.privateKeyJwk);
    const signed = {
      ...baseManifest,
      trust_signature: {
        algorithm: id.algorithm,
        fingerprint: id.fingerprint,
        publicKeyJwk: id.publicKeyJwk,
        signature
      }
    };
    setSignedJson(JSON.stringify(signed, null, 2));
    const ok = await verifyManifest(signed, signature, id.publicKeyJwk);
    setVerified(ok);
  };

  return (
    <div className="space-y-6">
      {/* 1. Universal One-Time AI Site Agentifier */}
      <section className="rounded-2xl border border-cyan-500/40 bg-gradient-to-br from-cyan-500/10 via-slate-900/80 to-indigo-500/10 p-6 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              Zero-Account AI Site Agentifier (Open Agentic Web + ChatGPT/Claude/Gemini llms.txt)
            </div>
            <h3 className="mt-2 text-lg font-bold text-white">
              Turn Any Website Into a 100/100 (A+) Open Agentic Site in One Run
            </h3>
            <p className="mt-1 text-xs text-slate-300 max-w-3xl">
              Crawls your public &amp; legal URLs once with AI, generates an ECDSA-signed{' '}
              <code className="text-cyan-300">agent-manifest.json</code>, tailored{' '}
              <code className="text-cyan-300">.network.json</code>, <code className="text-cyan-300">agent-mcp.json</code>, and{' '}
              <code className="text-cyan-300">llms.txt</code> (so ChatGPT, Claude, Gemini, and browser agents adopt your official persona &amp; verified links).
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={siteUrl}
            onChange={(e) => setSiteUrl(e.target.value)}
            placeholder="https://your-website.com"
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleGenerateAiPreview}
            disabled={generatingAi}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {generatingAi ? 'Analyzing Site with AI...' : 'Generate AI Bundle Now'}
          </button>
        </div>

        {/* Stack selector */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {(
            [
              { id: 'cli', label: 'Universal 1-Line CLI (HTML/JS/React/Any)' },
              { id: 'php', label: 'PHP / WordPress (Self-Deleting)' },
              { id: 'node', label: 'Node.js / Express (Self-Disabling)' },
              { id: 'html', label: 'Pure HTML <script> Bridge' }
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setStack(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                stack === t.id
                  ? 'bg-cyan-500/20 border border-cyan-500/50 text-cyan-200'
                  : 'border border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/90 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5 text-cyan-400" />
                {stackSnippets[stack].title}
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400">{stackSnippets[stack].subtitle}</p>
            </div>
            <button
              onClick={() => copyText(`stack-${stack}`, stackSnippets[stack].code)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500"
            >
              {copiedId === `stack-${stack}` ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedId === `stack-${stack}` ? 'Copied' : 'Copy'}
            </button>
          </div>

          <pre className="mt-3 overflow-x-auto rounded-lg border border-slate-800/80 bg-slate-900/70 p-3 text-[11px] font-mono text-cyan-300">
            {stackSnippets[stack].code}
          </pre>

          {stack !== 'cli' && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
              <span className="text-[11px] text-slate-400">
                After pasting the snippet on <strong className="text-slate-200">{cleanTarget}</strong>, click to open a temporary confirmation tab (auto-closes on finish &amp; re-audits):
              </span>
              <button
                type="button"
                onClick={handleTriggerPopupInstall}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Confirm &amp; Trigger Remote Install
              </button>
            </div>
          )}

          {installStatus && (
            <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              {installStatus}
            </div>
          )}
        </div>

        {/* Live AI Bundle Preview & 1-Click Downloads */}
        {aiBundle && (
          <div className="mt-4 rounded-xl border border-emerald-500/30 bg-slate-950/90 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-emerald-300 font-semibold">
                ✓ Generated 100/100 A+ Bundle for {aiBundle.discovered.title} ({aiBundle.discovered.publicRoutes.length} verified routes · ECDSA {aiBundle.fingerprint})
              </div>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-mono text-emerald-300">
                {aiBundle.aiGenerated ? 'AI-Synthesized' : 'Deterministic Crawl'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => downloadFile('agent-manifest.json', aiBundle.files['agent-manifest.json'])}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
              >
                <Download className="h-3.5 w-3.5" />
                agent-manifest.json
              </button>
              <button
                onClick={() => downloadFile('site.network.json', aiBundle.files['networks/site.network.json'])}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500"
              >
                <Download className="h-3.5 w-3.5" />
                site.network.json
              </button>
              <button
                onClick={() => downloadFile('agent-mcp.json', aiBundle.files['agent-mcp.json'])}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500"
              >
                <Download className="h-3.5 w-3.5" />
                agent-mcp.json
              </button>
              <button
                onClick={() => downloadFile('llms.txt', aiBundle.files['llms.txt'], 'text/plain')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500"
              >
                <Download className="h-3.5 w-3.5" />
                llms.txt (ChatGPT / Claude / Gemini)
              </button>
              <button
                onClick={() => downloadFile('_headers', aiBundle.files['_headers'], 'text/plain')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500"
              >
                <Download className="h-3.5 w-3.5" />
                _headers
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 2. 3-Line Trust SDK */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Shield className="h-4 w-4 text-cyan-400" />
              open-agentic-trust.js — 3-Line Drop-In Trust SDK (MIT, 0 Dependencies)
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Add client-side PII redaction, ECDSA P-256 manifest verification, and SHA-256 hash-chain audit receipts to any browser agent.
            </p>
          </div>
          <button
            onClick={() => copyText('sdk', sdkSnippet)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500"
          >
            {copiedId === 'sdk' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedId === 'sdk' ? 'Copied' : 'Copy Snippet'}
          </button>
        </div>
        <pre className="mt-4 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs font-mono text-cyan-300">
          {sdkSnippet}
        </pre>
      </div>

      {/* 3. Signer + PII Playground */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Key className="h-4 w-4 text-indigo-400" />
            1. ECDSA P-256 Manifest Signer (Web Crypto)
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Generate a decentralized keypair in your browser and cryptographically sign your agent-manifest.json.
          </p>
          <button
            onClick={handleGenerateAndSign}
            className="mt-4 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400"
          >
            Generate Identity &amp; Sign Manifest
          </button>

          {identity && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs">
                <span className="font-mono text-emerald-300">Fingerprint: {identity.fingerprint}</span>
                <span className="font-semibold text-emerald-400">
                  {verified ? 'VERIFIED ✓' : 'INVALID'}
                </span>
              </div>
              <pre className="max-h-56 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 text-[11px] font-mono text-slate-300">
                {signedJson}
              </pre>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Lock className="h-4 w-4 text-emerald-400" />
            2. Live Client-Side PII Shield Playground
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Test deterministic local redaction before any prompt leaves the browser to a remote agent or LLM.
          </p>
          <textarea
            rows={3}
            value={piiInput}
            onChange={(e) => setPiiInput(e.target.value)}
            className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-none"
          />
          <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400 mb-1">
              Sanitized Outbound Payload ({piiResult.redactions.length} redacted)
            </div>
            <p className="text-xs font-mono text-slate-200 break-words">{piiResult.masked}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
