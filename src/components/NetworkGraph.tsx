import { useEffect, useState } from 'react';
import { Cpu, Globe, ShieldCheck } from 'lucide-react';
import type { AgentEdge, AgentNode, PeerLink } from '../core/spec-validator';

interface NetworkGraphProps {
  agents: AgentNode[];
  edges: AgentEdge[];
  peers: PeerLink[];
  frontAgentId?: string;
}

export function NetworkGraph({ agents, edges, peers, frontAgentId }: NetworkGraphProps) {
  const safeAgents = Array.isArray(agents) ? agents.filter((a) => a && typeof a.id === 'string') : [];
  const safeEdges = Array.isArray(edges) ? edges.filter((e) => e && e.from && e.to) : [];
  const safePeers = Array.isArray(peers) ? peers.filter((p) => p && p.url) : [];

  const [selectedId, setSelectedId] = useState<string | null>(frontAgentId ?? safeAgents[0]?.id ?? null);

  useEffect(() => {
    setSelectedId(frontAgentId ?? safeAgents[0]?.id ?? null);
  }, [frontAgentId, safeAgents.map((a) => a.id).join('|')]);

  if (safeAgents.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-slate-400">
        Audit an Open Agentic Website first to visualize its live multi-agent topology.
      </div>
    );
  }

  const width = 760;
  const height = 380;
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.33;

  const positions = new Map<string, { x: number; y: number }>();
  const others = safeAgents.filter((a) => a.id !== frontAgentId || safeAgents.length === 1);

  safeAgents.forEach((agent) => {
    if (agent.id === frontAgentId && safeAgents.length > 1) {
      positions.set(agent.id, { x: cx, y: cy - 10 });
    } else {
      const idx = Math.max(0, others.findIndex((a) => a.id === agent.id));
      const angle = (idx / Math.max(1, others.length)) * Math.PI * 2 - Math.PI / 2;
      positions.set(agent.id, {
        x: cx + Math.cos(angle) * radius * 1.35,
        y: cy + Math.sin(angle) * radius * 0.92
      });
    }
  });

  const selected = safeAgents.find((a) => a.id === selectedId) ?? safeAgents[0];
  const selectedTools = Array.isArray(selected?.tools)
    ? selected.tools.map((t) => (typeof t === 'string' ? t : JSON.stringify(t)))
    : [];

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 backdrop-blur">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
            <Cpu className="h-4 w-4 text-cyan-400" />
            Live Multi-Agent Network Topology
          </div>
          <span className="text-xs text-slate-400">
            {safeAgents.length} agents · {safeEdges.length} edges · {safePeers.length} peers
          </span>
        </div>

        <svg viewBox={`0 0 ${width} ${height}`} className="w-full rounded-xl bg-slate-950/80 border border-slate-800/80">
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="26" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#38bdf8" opacity="0.7" />
            </marker>
          </defs>

          {safeEdges.map((edge, idx) => {
            const from = positions.get(edge.from);
            const to = positions.get(edge.to);
            if (!from || !to) return null;
            return (
              <line
                key={`${edge.from}-${edge.to}-${idx}`}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke="#38bdf8"
                strokeOpacity="0.45"
                strokeWidth="2"
                markerEnd="url(#arrow)"
              />
            );
          })}

          {safeAgents.map((agent) => {
            const pos = positions.get(agent.id);
            if (!pos) return null;
            const isFront = agent.id === frontAgentId;
            const isSelected = agent.id === selected?.id;
            const label = String(agent.id);
            const roleLabel = String(agent.role || 'agent').toUpperCase();
            return (
              <g
                key={agent.id}
                onClick={() => setSelectedId(agent.id)}
                className="cursor-pointer"
              >
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={isFront ? 34 : 28}
                  fill={isFront ? '#083344' : '#0f172a'}
                  stroke={isSelected ? '#22d3ee' : isFront ? '#06b6d4' : '#475569'}
                  strokeWidth={isSelected ? 3 : 2}
                />
                <text
                  x={pos.x}
                  y={pos.y + 4}
                  textAnchor="middle"
                  className="fill-slate-100 text-[11px] font-semibold select-none"
                >
                  {label.length > 14 ? label.slice(0, 12) + '…' : label}
                </text>
                <text
                  x={pos.x}
                  y={pos.y + (isFront ? 50 : 44)}
                  textAnchor="middle"
                  className="fill-slate-400 text-[10px] select-none"
                >
                  {isFront ? 'FRONT AGENT' : roleLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="space-y-4">
        {selected && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 backdrop-blur">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
              <ShieldCheck className="h-4 w-4" />
              Selected Agent Inspector
            </div>
            <h3 className="mt-2 text-lg font-semibold text-white break-words">
              {String(selected.name || selected.id)}
            </h3>
            <p className="text-xs text-slate-400 font-mono break-all">
              id: {String(selected.id)} · role: {String(selected.role || 'specialist')}
            </p>

            {selected.instructions && (
              <p className="mt-3 max-h-48 overflow-y-auto text-xs leading-relaxed text-slate-300 bg-slate-950/70 p-3 rounded-xl border border-slate-800 whitespace-pre-wrap break-words">
                {typeof selected.instructions === 'string'
                  ? selected.instructions
                  : JSON.stringify(selected.instructions, null, 2)}
              </p>
            )}

            {selectedTools.length > 0 && (
              <div className="mt-4">
                <div className="text-xs font-medium text-slate-400 mb-2">Declared Tools / MCP</div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedTools.map((t, i) => (
                    <span
                      key={`${t}-${i}`}
                      className="rounded-md bg-cyan-500/10 border border-cyan-500/30 px-2 py-0.5 text-[11px] font-mono text-cyan-300 break-all"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 backdrop-blur">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-400 mb-3">
            <Globe className="h-4 w-4" />
            Peer Discovery (links.json / allowed_peers)
          </div>
          {safePeers.length === 0 ? (
            <p className="text-xs text-slate-400">No external peer sites declared.</p>
          ) : (
            <ul className="space-y-2">
              {safePeers.map((peer) => (
                <li key={peer.id} className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
                  <div className="text-xs font-semibold text-slate-200">{String(peer.name || peer.id)}</div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">{String(peer.url)}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
