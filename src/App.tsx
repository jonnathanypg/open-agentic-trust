import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Code2,
  Cpu,
  Flame,
  KeyRound,
  Radar,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import { scanAgenticSite } from './core/site-scanner';
import type { SiteAuditReport } from './core/spec-validator';
import {
  getDemoTurnsUsed,
  loadLlmConfig,
  MAX_FREE_DEMO_TURNS,
  saveLlmConfig,
  type LlmConfig
} from './llm/router';
import { AgentChat } from './components/AgentChat';
import { DeveloperSdkTab } from './components/DeveloperSdkTab';
import { LlmSettingsModal } from './components/LlmSettingsModal';
import { NetworkGraph } from './components/NetworkGraph';
import { RedTeamHardenerTab } from './components/RedTeamHardenerTab';
import { StarterBundleCard } from './components/StarterBundleCard';

type TabId = 'inspector' | 'topology' | 'redteam' | 'sandbox' | 'sdk';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('inspector');
  const [targetUrl, setTargetUrl] = useState('');
  const [scanning, setScanning] = useState(false);
  const [report, setReport] = useState<SiteAuditReport | null>(null);
  const [llmConfig, setLlmConfig] = useState<LlmConfig>(() => loadLlmConfig());
  const [settingsOpen, setSettingsOpen] = useState(false);

  const runScan = async (urlToScan: string) => {
    if (!urlToScan.trim()) return;
    setScanning(true);
    try {
      const res = await scanAgenticSite(urlToScan);
      setReport(res);
      setTargetUrl(res.targetUrl.replace(/\/agent-manifest\.json$/i, ''));
    } finally {
      setScanning(false);
    }
  };

  const handleSaveLlm = (next: LlmConfig) => {
    setLlmConfig(next);
    saveLlmConfig(next);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-white">AWTI</h1>
                <span className="rounded-md bg-cyan-500/10 border border-cyan-500/30 px-1.5 py-0.5 text-[10px] font-mono text-cyan-300">
                  SPEC v0.3
                </span>
              </div>
              <p className="text-[11px] text-slate-400">AgenticWeb Trust &amp; Inspector · 100% Browser-Native</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/agent-manifest.json"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300"
            >
              agent-manifest.json
            </a>
            <button
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500"
            >
              <KeyRound className="h-3.5 w-3.5 text-cyan-400" />
              {llmConfig.provider === 'offline'
                ? `Free Demo (${Math.max(0, MAX_FREE_DEMO_TURNS - getDemoTurnsUsed())}/${MAX_FREE_DEMO_TURNS} today)`
                : `LLM: ${llmConfig.provider}`}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 space-y-6">
        {/* Scanner Hero */}
        <section className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-xl font-bold text-white">
                Inspect, Verify &amp; Shield Any Open Agentic Website
              </h2>
              <p className="mt-1 text-xs text-slate-400 max-w-2xl">
                Paste any Open Agentic Website URL to validate its <code className="text-cyan-300">agent-manifest.json</code>,{' '}
                <code className="text-cyan-300">.network.json</code>, CORS headers, prompt-injection posture, and ECDSA cryptographic identity — directly in your browser.
              </p>
            </div>
            {report && (
              <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/90 px-4 py-3 shrink-0">
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Trust Score</div>
                  <div className="text-2xl font-extrabold text-cyan-400">{report.trustScore}/100</div>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-lg font-black text-cyan-300">
                  {report.grade}
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runScan(targetUrl);
            }}
            className="mt-5 flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://example-agentic-site.com"
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={scanning || !targetUrl.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Radar className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} />
              {scanning ? 'Scanning...' : 'Audit Site'}
            </button>
          </form>
        </section>

        {/* Navigation Tabs */}
        <nav className="flex flex-wrap gap-2">
          {(
            [
              { id: 'inspector', label: 'Site Inspector', icon: Activity },
              { id: 'topology', label: 'Live Topology Graph', icon: Cpu },
              { id: 'redteam', label: 'Red-Team & Auto-Harden', icon: Flame },
              { id: 'sandbox', label: 'Agentic Sandbox Chat', icon: Bot },
              { id: 'sdk', label: 'Developer SDK & Signer', icon: Code2 }
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                activeTab === id
                  ? 'bg-cyan-500/15 border border-cyan-500/50 text-cyan-300'
                  : 'border border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </nav>

        {/* Tab Content */}
        {activeTab === 'inspector' && report && (
          <div className="space-y-5">
            {/* Lighthouse-style 4 Category Sub-Scores + Live Telemetry */}
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  { label: 'Spec Conformance', value: report.categoryScores.spec },
                  { label: 'Security & Safety', value: report.categoryScores.security },
                  { label: 'Performance & Edge', value: report.categoryScores.performance },
                  { label: 'Crypto Identity', value: report.categoryScores.identity }
                ] as const
              ).map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 backdrop-blur flex items-center justify-between"
                >
                  <div>
                    <div className="text-[11px] font-medium text-slate-400">{item.label}</div>
                    <div className="mt-1 text-xl font-bold text-white">{item.value}%</div>
                  </div>
                  <div
                    className={`h-2.5 w-2.5 rounded-full ${
                      item.value >= 85
                        ? 'bg-emerald-400'
                        : item.value >= 60
                          ? 'bg-amber-400'
                          : 'bg-rose-400'
                    }`}
                  />
                </div>
              ))}
            </section>

            {/* Telemetry Strip */}
            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-800/80 bg-slate-950/70 px-4 py-2.5 text-xs font-mono text-slate-400">
              <span>
                Manifest:{' '}
                <strong className="text-slate-200">
                  {report.metrics.manifestLatencyMs !== null ? `${Math.round(report.metrics.manifestLatencyMs)}ms` : 'N/A'}
                </strong>
              </span>
              <span>
                Payload: <strong className="text-slate-200">{report.metrics.totalPayloadKb} KB</strong>
              </span>
              <span>
                Agents: <strong className="text-slate-200">{report.metrics.agentCount}</strong>
              </span>
              <span>
                Edges: <strong className="text-slate-200">{report.metrics.edgeCount}</strong>
              </span>
              <span>
                Peers: <strong className="text-slate-200">{report.metrics.peerCount}</strong>
              </span>
            </div>

            {/* Starter Generator for 0% traditional sites */}
            {!report.manifest && (
              <StarterBundleCard
                targetUrl={report.targetUrl}
                onOpenAgentifier={() => setActiveTab('sdk')}
              />
            )}

            {/* Detailed Audit Checks */}
            <section className="grid gap-4 md:grid-cols-2">
              {report.checks.map((check) => (
                <div
                  key={check.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 backdrop-blur flex items-start gap-3"
                >
                  {check.severity === 'pass' && <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />}
                  {check.severity === 'warn' && <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />}
                  {check.severity === 'fail' && <XCircle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white">{check.title}</h3>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-300 shrink-0">
                        {check.points}/{check.maxPoints} pts
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{check.detail}</p>
                    {check.fix && (
                      <div className="mt-2 rounded-lg border border-cyan-500/20 bg-cyan-500/5 px-2.5 py-1.5 text-[11px] text-cyan-200/90">
                        <span className="font-semibold text-cyan-400">How to fix: </span>
                        {check.fix}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </section>
          </div>
        )}

        {activeTab === 'topology' && (
          <NetworkGraph
            agents={report?.network?.agents ?? []}
            edges={report?.network?.edges ?? []}
            peers={report?.peers ?? []}
            frontAgentId={report?.network?.front_agent}
          />
        )}

        {activeTab === 'redteam' && <RedTeamHardenerTab report={report} />}

        {activeTab === 'sandbox' && (
          <AgentChat
            llmConfig={llmConfig}
            report={report}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {activeTab === 'sdk' && (
          <DeveloperSdkTab
            currentManifest={report?.manifest ?? null}
            auditedUrl={report?.targetUrl || targetUrl}
            onReaudit={(url) => {
              setTargetUrl(url);
              setActiveTab('inspector');
              runScan(url);
            }}
          />
        )}
      </main>

      <footer className="border-t border-slate-800/80 py-5 text-center text-xs text-slate-500 space-y-1">
        <div>
          Open Agentic Web Challenge ·{' '}
          <a
            href="https://github.com/jonnathanypg/open-agentic-trust"
            target="_blank"
            rel="noreferrer"
            className="text-slate-300 hover:text-cyan-400 hover:underline"
          >
            GitHub (MIT License)
          </a>{' '}
          · Zero server-side agent runtime required
        </div>
        <div>
          Developed by{' '}
          <a
            href="https://www.linkedin.com/in/jonnathanypg/"
            target="_blank"
            rel="noreferrer"
            className="text-slate-300 font-medium hover:text-cyan-400 hover:underline"
          >
            Jonnathan Peña
          </a>{' '}
          · Free community infrastructure sponsored by{' '}
          <a
            href="https://fundacionunderlife.org"
            target="_blank"
            rel="noreferrer"
            className="text-cyan-400 hover:underline"
          >
            Fundación Underlife
          </a>
        </div>
      </footer>

      <LlmSettingsModal
        open={settingsOpen}
        config={llmConfig}
        onSave={handleSaveLlm}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
