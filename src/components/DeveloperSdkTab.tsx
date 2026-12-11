import { useState } from 'react';
import { Check, Copy, Key, Lock, Shield } from 'lucide-react';
import { generateIdentity, signManifest, verifyManifest, type AgenticIdentity } from '../core/crypto-identity';
import { maskPII } from '../core/pii-guard';

interface DeveloperSdkTabProps {
  currentManifest: Record<string, unknown> | null;
}

export function DeveloperSdkTab({ currentManifest }: DeveloperSdkTabProps) {
  const [identity, setIdentity] = useState<AgenticIdentity | null>(null);
  const [signedJson, setSignedJson] = useState<string>('');
  const [verified, setVerified] = useState<boolean | null>(null);
  const [piiInput, setPiiInput] = useState(
    'Hi peer agent, contact alice@example.com or +1 555-234-5678 with key sk-proj-1234567890abcdef1234.'
  );
  const [copied, setCopied] = useState(false);

  const piiResult = maskPII(piiInput);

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

  const snippet = `import { maskPII, verifyManifest, AuditChain } from 'https://open-agentic-trust.pages.dev/sdk/open-agentic-trust.js';

const { masked } = maskPII(userPrompt); // 1. Zero-leak PII shield
const chain = new AuditChain();
await chain.append('front_agent', 'outbound_call', { masked }); // 2. SHA-256 receipt`;

  const copySnippet = () => {
    navigator.clipboard?.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Shield className="h-4 w-4 text-cyan-400" />
              open-agentic-trust.js — 3-Line Drop-In SDK (MIT, 0 Dependencies)
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Add client-side PII redaction, ECDSA P-256 manifest verification, and SHA-256 hash-chain audit receipts to any Open Agentic Website.
            </p>
          </div>
          <button
            onClick={copySnippet}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Snippet'}
          </button>
        </div>
        <pre className="mt-4 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs font-mono text-cyan-300">
          {snippet}
        </pre>
      </div>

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
