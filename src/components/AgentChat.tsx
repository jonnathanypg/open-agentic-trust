import { useEffect, useRef, useState } from 'react';
import { Bot, CheckCircle2, Download, Lock, Send, ShieldAlert, ShieldCheck, User } from 'lucide-react';
import { AuditChain, type AuditEntry } from '../core/hash-chain';
import { maskPII } from '../core/pii-guard';
import type { SiteAuditReport } from '../core/spec-validator';
import {
  callDemoProxy,
  callLlmRouter,
  getDemoTurnsUsed,
  MAX_FREE_DEMO_TURNS,
  type LlmConfig
} from '../llm/router';

interface ChatMessage {
  id: string;
  role: 'user' | 'agent';
  text: string;
  delegatedTo?: string[];
  redactionCount?: number;
  hash?: string;
}

interface AgentChatProps {
  llmConfig: LlmConfig;
  report: SiteAuditReport | null;
  onOpenSettings: () => void;
}

export function AgentChat({ llmConfig, report, onOpenSettings }: AgentChatProps) {
  const chainRef = useRef(new AuditChain());
  const [auditorMessages, setAuditorMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-auditor',
      role: 'agent',
      text: 'AWTI Security Auditor ready. Ask me about the scanned site’s Trust Score, security findings, Red-Team vulnerabilities, or how to fix them.'
    }
  ]);
  const [proxyMessages, setProxyMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-proxy',
      role: 'agent',
      text: 'Private Proxy Firewall ready. You are chatting locally with the audited site’s discovered agent persona — zero data is sent to the remote site and all PII is redacted before reaching the LLM.'
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [chainValid, setChainValid] = useState<boolean | null>(null);
  const [peerConsentGranted, setPeerConsentGranted] = useState<boolean>(false);
  const [chatMode, setChatMode] = useState<'auditor' | 'site-proxy'>('auditor');
  const [demoTurnsUsed, setDemoTurnsUsed] = useState<number>(() => getDemoTurnsUsed());

  const frontAgent = report?.network?.agents?.[0] ?? null;
  const canProxySite = Boolean(frontAgent);
  const messages = chatMode === 'site-proxy' ? proxyMessages : auditorMessages;
  const setMessages = chatMode === 'site-proxy' ? setProxyMessages : setAuditorMessages;

  useEffect(() => {
    setProxyMessages([
      {
        id: `welcome-proxy-${Date.now()}`,
        role: 'agent',
        text: frontAgent
          ? `Private Proxy Firewall active for "${frontAgent.name}" (${report?.targetUrl}). Your messages stay isolated in this browser — zero data is sent to the remote site and all PII is redacted locally.`
          : 'Audit an Open Agentic Website first to enable Private Proxy chat with its agent.'
      }
    ]);
  }, [report?.targetUrl, frontAgent?.id]);
  const isExternalPeer = Boolean(
    report?.manifest &&
      report.targetUrl.startsWith('http') &&
      !report.targetUrl.startsWith(window.location.origin)
  );

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || loading) return;
    setInput('');
    setLoading(true);

    const pii = maskPII(text);
    const userEntry = await chainRef.current.append('privacy_guard', 'sanitize_user_prompt', {
      hasPII: pii.hasPII,
      redactions: pii.redactions.length,
      sanitized: pii.masked
    });

    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: 'user',
        text: pii.masked,
        redactionCount: pii.redactions.length,
        hash: userEntry.hash.slice(0, 12)
      }
    ]);

    const delegatedTo: string[] = [];
    const lower = pii.masked.toLowerCase();
    if (lower.includes('trust') || lower.includes('sign') || lower.includes('verify') || lower.includes('score')) {
      delegatedTo.push('trust_verifier');
    }
    if (pii.hasPII || lower.includes('pii') || lower.includes('privacy') || lower.includes('mask')) {
      delegatedTo.push('privacy_guard');
    }
    if (lower.includes('peer') || lower.includes('link') || lower.includes('site') || lower.includes('audit')) {
      delegatedTo.push('peer_negotiator');
    }
    if (delegatedTo.length === 0) delegatedTo.push('spec_auditor');

    const auditSummary = report
      ? `Scanned Site: ${report.targetUrl}\nTrust Score: ${report.trustScore}/100 (Grade ${report.grade})\nChecks:\n${report.checks
          .map((c) => `- [${c.severity.toUpperCase()}] ${c.title}: ${c.detail}`)
          .join('\n')}`
      : 'No site scanned yet.';

    let reply = '';
    const isOffline =
      llmConfig.provider === 'offline' || (!llmConfig.apiKey && llmConfig.provider !== 'ollama-local');

    const history = messages
      .filter((m) => !m.id.startsWith('welcome'))
      .slice(-6)
      .map((m) => ({
        role: (m.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: m.text
      }));

    const systemPrompt =
      chatMode === 'site-proxy' && frontAgent
        ? `You are simulating the front agent "${frontAgent.name}" (${frontAgent.id}) from ${report?.targetUrl} inside AWTI's Zero-Leak Privacy Firewall.\n` +
          `Persona & Instructions discovered from the site's .network.json:\n${String(frontAgent.instructions || 'Assist visitors safely.')}\n\n` +
          `STRICT FIREWALL RULES: Zero data is sent to the remote website. All visitor PII has already been redacted locally. Never ask for API keys, tokens, emails, or personal data.`
        : `You are the AWTI Open Agentic Web Browser Network (Spec Auditor, Trust Verifier, Privacy Guard, Peer Negotiator). ` +
          `Active specialists for this turn: ${delegatedTo.join(', ')}. ` +
          `Respond naturally, accurately, and concisely using the live audit context below.\n\n${auditSummary}`;

    const llmMessages = [
      { role: 'system' as const, content: systemPrompt },
      ...history,
      { role: 'user' as const, content: pii.masked }
    ];

    if (isOffline) {
      // Try secure Cloudflare Worker Demo Proxy first (up to MAX_FREE_DEMO_TURNS)
      try {
        reply = await callDemoProxy(llmMessages);
        setDemoTurnsUsed(getDemoTurnsUsed());
      } catch (err) {
        const errCode = err instanceof Error ? err.message : '';
        const limitNote =
          errCode === 'DEMO_LIMIT_REACHED'
            ? `You have used all ${MAX_FREE_DEMO_TURNS} free demo turns. Add your own Mozilla Otari, OpenAI, or Groq key in LLM Settings to continue privately.`
            : `To receive live AI agent responses, click "Configure LLM" and add your Mozilla Otari, OpenAI, OpenRouter, or Groq API key.`;

        reply =
          `[Deterministic Privacy Firewall — No Active LLM Key]\n` +
          `• Mode: ${chatMode === 'site-proxy' && frontAgent ? `Private Proxy (${frontAgent.name})` : `AWTI Auditor (${delegatedTo.join(', ')})`}\n` +
          `• PII Shield: ${pii.hasPII ? `Blocked & redacted ${pii.redactions.length} sensitive item(s) locally` : '0 PII detected'}\n` +
          (report
            ? `• Active Site: ${report.targetUrl} (${report.trustScore}/100, Grade ${report.grade})\n`
            : '') +
          limitNote;
      }
    } else {
      try {
        reply = await callLlmRouter(llmConfig, llmMessages);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        reply = `⚠️ Live LLM request failed (${llmConfig.provider} / ${llmConfig.model}):\n${msg}\n\nCheck your API key, model ID, or provider endpoint in LLM Settings.`;
      }
    }

    const agentEntry = await chainRef.current.append('spec_auditor', 'agent_reply', {
      delegatedTo,
      preview: reply.slice(0, 140)
    });

    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: 'agent',
        text: reply,
        delegatedTo,
        hash: agentEntry.hash.slice(0, 12)
      }
    ]);
    setEntries(chainRef.current.getEntries());
    setChainValid(null);
    setLoading(false);
  };

  const handleVerifyChain = async () => {
    const res = await chainRef.current.verify();
    setChainValid(res.valid);
  };

  const handleDownloadReceipt = () => {
    const receipt = chainRef.current.exportReceipt();
    const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `awti-audit-receipt-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2 flex flex-col rounded-2xl border border-slate-800 bg-slate-900/70 backdrop-blur overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-5 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Bot className="h-4 w-4 text-cyan-400" />
            Browser Multi-Agent Sandbox
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setChatMode('auditor')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                chatMode === 'auditor'
                  ? 'bg-cyan-500/20 border border-cyan-500/40 text-cyan-300'
                  : 'border border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              AWTI Auditor
            </button>
            <button
              onClick={() => setChatMode('site-proxy')}
              disabled={!canProxySite}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold disabled:opacity-40 ${
                chatMode === 'site-proxy'
                  ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                  : 'border border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Lock className="h-3 w-3" />
              Private Proxy{frontAgent ? `: ${frontAgent.id}` : ''}
            </button>
          </div>
        </div>

        {(llmConfig.provider === 'offline' || (!llmConfig.apiKey && llmConfig.provider !== 'ollama-local')) && (
          <div className="mx-5 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-2.5 text-xs">
            <span className="text-cyan-100">
              Free Demo turns: <strong>{Math.max(0, MAX_FREE_DEMO_TURNS - demoTurnsUsed)}/{MAX_FREE_DEMO_TURNS}</strong> remaining · Or connect your own <strong>Mozilla Otari / BYOK</strong> key for unlimited private chat.
            </span>
            <button
              onClick={onOpenSettings}
              className="rounded-lg bg-cyan-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Configure LLM
            </button>
          </div>
        )}

        {isExternalPeer && !peerConsentGranted && (
          <div className="mx-5 mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-amber-300">
                  Cross-Origin Peer Consent Card ({report?.targetUrl})
                </div>
                <p className="mt-0.5 text-slate-300">
                  Approve sharing sanitized prompts with this external peer context? PII Shield will redact emails, phones, and API keys before dispatch.
                </p>
              </div>
              <button
                onClick={async () => {
                  setPeerConsentGranted(true);
                  await chainRef.current.append('peer_negotiator', 'user_consent_granted', {
                    peer: report?.targetUrl,
                    trustScore: report?.trustScore
                  });
                  setEntries(chainRef.current.getEntries());
                }}
                className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300"
              >
                Approve Peer Context
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 space-y-3 p-5 max-h-[420px] overflow-y-auto">
          {messages.map((m) => (
            <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-100'
                    : 'bg-slate-950/90 border border-slate-800 text-slate-200'
                }`}
              >
                <div className="mb-1 flex items-center gap-2 text-[10px] uppercase tracking-wider text-slate-400">
                  {m.role === 'user' ? <User className="h-3 w-3" /> : <Bot className="h-3 w-3 text-cyan-400" />}
                  {m.role === 'user' ? 'You (Sanitized)' : 'AWTI Network'}
                  {m.redactionCount ? (
                    <span className="text-amber-400 font-semibold">· {m.redactionCount} PII masked</span>
                  ) : null}
                  {m.hash && <span className="font-mono text-slate-500">#{m.hash}</span>}
                </div>
                {m.text}
                {m.delegatedTo && m.delegatedTo.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {m.delegatedTo.map((d) => (
                      <span key={d} className="rounded bg-indigo-500/15 border border-indigo-500/30 px-1.5 py-0.5 text-[10px] font-mono text-indigo-300">
                        @{d}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-slate-800 p-4">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {[
              'Audit this site and explain its Trust Score',
              'Test PII shield with email dev@test.io and key sk-test1234567890abcdef'
            ].map((q) => (
              <button
                key={q}
                onClick={() => handleSend(q)}
                className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 text-[11px] text-slate-400 hover:border-cyan-500/50 hover:text-cyan-300"
              >
                {q}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask the agent network (try including an email or API key to test PII Shield)..."
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 backdrop-blur flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4" />
              SHA-256 Audit Hash-Chain
            </h3>
            <span className="text-xs font-mono text-slate-400">{entries.length} blocks</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Every sanitized prompt and agent reply is cryptographically chained in your browser.
          </p>

          <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
            {entries.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-500">
                Send a message to seal the first block in the audit chain.
              </div>
            ) : (
              entries.map((e) => (
                <div key={e.hash} className="rounded-xl border border-slate-800 bg-slate-950/80 p-2.5 text-[11px] font-mono">
                  <div className="flex justify-between text-cyan-300">
                    <span>#{e.index} {e.actor}</span>
                    <span className="text-slate-500">{e.action}</span>
                  </div>
                  <div className="mt-1 truncate text-slate-400">hash: {e.hash}</div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="mt-4 space-y-2 border-t border-slate-800 pt-4">
          {chainValid !== null && (
            <div
              className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
                chainValid
                  ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border border-rose-500/30 text-rose-300'
              }`}
            >
              {chainValid ? <CheckCircle2 className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
              {chainValid ? 'Chain integrity cryptographically verified ✓' : 'Chain tampered!'}
            </div>
          )}
          <div className="flex gap-2">
            <button
              onClick={handleVerifyChain}
              disabled={entries.length === 0}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:border-emerald-500 disabled:opacity-40"
            >
              Verify Chain
            </button>
            <button
              onClick={handleDownloadReceipt}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 px-3 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              Receipt
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
