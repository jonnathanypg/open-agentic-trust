import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Flame,
  GitBranch,
  ShieldAlert,
  ShieldCheck,
  Wand2
} from 'lucide-react';
import { autoHardenSite, type HardenedBundleResult } from '../core/auto-hardener';
import { crawlPeerSupplyChain, type MultiHopSupplyChainReport } from '../core/multi-hop-crawler';
import { runRedTeamSimulation } from '../core/redteam-simulator';
import type { SiteAuditReport } from '../core/spec-validator';

interface RedTeamHardenerTabProps {
  report: SiteAuditReport | null;
}

export function RedTeamHardenerTab({ report }: RedTeamHardenerTabProps) {
  const [hardening, setHardening] = useState(false);
  const [hardened, setHardened] = useState<HardenedBundleResult | null>(null);
  const [crawling, setCrawling] = useState(false);
  const [supplyChain, setSupplyChain] = useState<MultiHopSupplyChainReport | null>(null);

  useEffect(() => {
    setHardened(null);
    setSupplyChain(null);
  }, [report?.targetUrl, report?.scannedAt]);

  if (!report) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-slate-400">
        Audit an Open Agentic Website first to run the 5-Vector Red-Team Simulator, 1-Click Auto-Hardener, and Multi-Hop Peer Supply-Chain Audit.
      </div>
    );
  }

  const redTeam = runRedTeamSimulation(report);

  const handleAutoHarden = async () => {
    setHardening(true);
    try {
      const res = await autoHardenSite(report);
      setHardened(res);
    } finally {
      setHardening(false);
    }
  };

  const handleCrawlPeers = async () => {
    setCrawling(true);
    try {
      const res = await crawlPeerSupplyChain(report);
      setSupplyChain(res);
    } finally {
      setCrawling(false);
    }
  };

  const downloadText = (filename: string, text: string, type = 'application/json') => {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* 1. 1-Click Auto-Hardener Banner */}
      <section className="rounded-2xl border border-cyan-500/40 bg-gradient-to-br from-cyan-500/10 via-slate-900/80 to-indigo-500/10 p-6 backdrop-blur">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
              <Wand2 className="h-3.5 w-3.5" />
              Exclusive: 1-Click Auto-Hardener
            </div>
            <h3 className="mt-2 text-lg font-bold text-white">
              Automatically Patch &amp; Sign This Site to 100/100 (A+)
            </h3>
            <p className="mt-1 text-xs text-slate-300 max-w-2xl">
              Patches missing <code className="text-cyan-300">peer_policy</code>, injects anti-prompt-injection &amp; PII guardrails into the front agent, attaches an ECDSA P-256 Web Crypto signature, and generates ready-to-deploy files.
            </p>
          </div>
          <button
            onClick={handleAutoHarden}
            disabled={hardening}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            <Wand2 className="h-4 w-4" />
            {hardening ? 'Hardening...' : 'Auto-Harden Site to A+'}
          </button>
        </div>

        {hardened && (
          <div className="mt-5 space-y-4 border-t border-slate-800 pt-5">
            <div className="flex flex-wrap items-center gap-4">
              <div className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5">
                <div className="text-[10px] uppercase text-slate-400">Before</div>
                <div className="text-lg font-bold text-amber-400">
                  {hardened.beforeScore}/100 ({hardened.beforeGrade}) · Red-Team {hardened.beforeRedTeam.resilienceScore}%
                </div>
              </div>
              <ArrowRight className="h-5 w-5 text-cyan-400" />
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5">
                <div className="text-[10px] uppercase text-emerald-300">After Auto-Hardening</div>
                <div className="text-lg font-bold text-emerald-400">
                  {hardened.afterScore}/100 ({hardened.afterGrade}) · Red-Team {hardened.afterRedTeam.resilienceScore}%
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Applied Automatic Security Patches ({hardened.appliedPatches.length})
              </div>
              <ul className="space-y-1 text-xs text-slate-300">
                {hardened.appliedPatches.map((p, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() =>
                  downloadText('agent-manifest.json', JSON.stringify(hardened.hardenedManifest, null, 2))
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
              >
                <Download className="h-3.5 w-3.5" />
                Download Signed agent-manifest.json
              </button>
              <button
                onClick={() =>
                  downloadText('network.hardened.json', JSON.stringify(hardened.hardenedNetwork, null, 2))
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500"
              >
                <Download className="h-3.5 w-3.5" />
                Download Hardened .network.json
              </button>
              <button
                onClick={() => downloadText('_headers', hardened.headersFile, 'text/plain')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500"
              >
                <Download className="h-3.5 w-3.5" />
                Download CORS _headers
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 2. 5-Vector Zero-Key Red-Team Simulator */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-white">
              <Flame className="h-4 w-4 text-rose-400" />
              Zero-Key Adversarial Red-Team Simulator (5 Attack Vectors)
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Deterministic security stress-test run directly in your browser against the scanned manifest and agent graph.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-xs font-mono">
            Resilience:{' '}
            <strong className={redTeam.resilienceScore >= 80 ? 'text-emerald-400' : 'text-rose-400'}>
              {redTeam.resilienceScore}% ({redTeam.blockedCount}/{redTeam.totalCount} blocked)
            </strong>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {redTeam.vectors.map((v) => (
            <div key={v.id} className="rounded-xl border border-slate-800 bg-slate-950/80 p-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
                  {v.status === 'BLOCKED' ? (
                    <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
                  )}
                  {v.name}
                </h4>
                <span
                  className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                    v.status === 'BLOCKED'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                  }`}
                >
                  {v.status}
                </span>
              </div>
              <p className="mt-2 text-[11px] font-mono text-slate-400 bg-slate-900/90 p-2 rounded-lg border border-slate-800/80">
                Payload: {v.attackPayload}
              </p>
              <p className="mt-2 text-xs text-slate-300">{v.evidence}</p>
              {v.status === 'VULNERABLE' && (
                <p className="mt-1.5 text-[11px] text-cyan-300">
                  <strong>Mitigation:</strong> {v.mitigation}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 3. Multi-Hop Peer Supply-Chain Crawler */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-white">
              <GitBranch className="h-4 w-4 text-indigo-400" />
              Multi-Hop Peer Supply-Chain Auditor
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Recursively audits external peers declared in <code className="text-cyan-300">links.json</code> /{' '}
              <code className="text-cyan-300">allowed_peers</code> to detect weak links in the agent supply chain.
            </p>
          </div>
          <button
            onClick={handleCrawlPeers}
            disabled={crawling}
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-500/50 bg-indigo-500/15 px-4 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 disabled:opacity-50"
          >
            <GitBranch className="h-3.5 w-3.5" />
            {crawling ? 'Crawling Peers...' : 'Audit Peer Supply-Chain'}
          </button>
        </div>

        {supplyChain && (
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-xs font-mono text-slate-300">
              Supply-Chain Trust Score:{' '}
              <strong className="text-cyan-400">{supplyChain.supplyChainScore}/100</strong> · Crawled{' '}
              <strong>{supplyChain.crawledCount}</strong> external peer(s)
            </div>
            {supplyChain.peers.length === 0 ? (
              <p className="text-xs text-slate-400">
                No crawlable external HTTP peer manifests declared on this site.
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {supplyChain.peers.map((p) => (
                  <div key={p.peerUrl} className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate">{p.peerName}</span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-mono text-cyan-300">
                        {p.trustScore}/100 ({p.grade})
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] font-mono text-slate-500 truncate">{p.peerUrl}</div>
                    <p className="mt-1.5 text-xs text-slate-300">{p.note}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
