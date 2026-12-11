import { useState } from 'react';
import { Cpu, Globe, ShieldCheck } from 'lucide-react';
import type { AgentEdge, AgentNode, PeerLink } from '../core/spec-validator';

interface NetworkGraphProps {
  agents: AgentNode[];
  edges: AgentEdge[];
  peers: PeerLink[];
  frontAgentId?: string;
}

export function NetworkGraph({ agents, edges, peers, frontAgentId }: NetworkGraphProps) {
  const [selectedId, setSelectedId] = useState<string | null>(frontAgentId ?? agents[0]?.id ?? null);

  if (agents.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-slate-400">
        Scan an Open Agentic Website to visualize its live multi-agent topology.
      </div>
    );
  }

  const width = 760;
  const height = 380;
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.33;

  const positions = new Map<string, { x: number; y: number }>();
  agents.forEach((agent, i) => {
    if (agent.id === frontAgentId && agents.length > 1) {
      positions.set(agent.id, { x: cx, y: cy - 10 });
    } else {
      const others = agents.filter((a) => a.id !== frontAgentId || agents.length === 1);
      const idx = others.findIndex((a) => a.id === agent.id);
      const angle = (idx / Math.max(1, others.length)) * Math.PI * 2 - Math.PI / 2;
      positions.set(agent.id, {
        x: cx + Math.cos(angle) * radius * 1.35,
        y: cy + Math.sin(angle) * radius * 0.92
      });
    }
  });

  const selected = agents.find((a) => a.id === selectedId) ?? agents[0];

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 backdrop-blur">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
            <Cpu className="h-4 w-4 text-cyan-400" />
            Live Multi-Agent Network Topology
          </div>
          <span className="text-xs text-slate-400">
            {agents.length} agents · {edges.length} edges · {peers.length} peers
          </span>
        </div>

        <svg viewBox={`0 0 ${width} ${height}`} className="w-full rounded-xl bg-slate-950/80 border border-slate-800/80">
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="26" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#38bdf8" opacity="0.7" />
            </marker>
          </defs>

          {edges.map((edge, idx) => {
            const from = positions.get(edge.from);
            const to = positions.get(edge.to);
            if (!from || !to) return null;
            return (
              <g key={`${edge.from}-${edge.to}-${idx}`}>
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke="#38bdf8"
                  strokeOpacity="0.45"
                  strokeWidth="2"
                  markerEnd="url(#arrow)"
                />
              </g>
            );
          })}

          {agents.map((agent) => {
            const pos = positions.get(agent.id);
            if (!pos) return null;
            const isFront = agent.id === frontAgentId;
            const isSelected = agent.id === selected?.id;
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
                  {agent.id.length > 14 ? agent.id.slice(0, 12) + '…' : agent.id}
                </text>
                <text
                  x={pos.x}
                  y={pos.y + (isFront ? 50 : 44)}
                  textAnchor="middle"
                  className="fill-slate-400 text-[10px] select-none"
                >
                  {isFront ? 'FRONT AGENT' : agent.role.toUpperCase()}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 backdrop-blur">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <ShieldCheck className="h-4 w-4" />
            Selected Agent Inspector
          </div>
          <h3 className="mt-2 text-lg font-semibold text-white">{selected.name}</h3>
          <p className="text-xs text-slate-400 font-mono">id: {selected.id} · role: {selected.role}</p>

          {selected.instructions && (
            <p className="mt-3 text-xs leading-relaxed text-slate-300 bg-slate-950/70 p-3 rounded-xl border border-slate-800">
              {selected.instructions}
            </p>
          )}

          {selected.tools && selected.tools.length > 0 && (
            <div className="mt-4">
              <div className="text-xs font-medium text-slate-400 mb-2">Declared Tools / MCP</div>
              <div className="flex flex-wrap gap-1.5">
                {selected.tools.map((t) => (
                  <span key={t} className="rounded-md bg-cyan-500/10 border border-cyan-500/30 px-2 py-0.5 text-[11px] font-mono text-cyan-300">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 backdrop-blur">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-400 mb-3">
            <Globe className="h-4 w-4" />
            Peer Discovery (links.json)
          </div>
          {peers.length === 0 ? (
            <p className="text-xs text-slate-400">No external peer sites declared.</p>
          ) : (
            <ul className="space-y-2">
              {peers.map((peer) => (
                <li key={peer.id} className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
                  <div className="text-xs font-semibold text-slate-200">{peer.name}</div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">{peer.url}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
