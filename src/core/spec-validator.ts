import { verifyManifest } from './crypto-identity';

export type CheckSeverity = 'pass' | 'warn' | 'fail';

export interface AuditCheck {
  id: string;
  category: 'spec' | 'security' | 'performance' | 'identity';
  title: string;
  severity: CheckSeverity;
  points: number;
  maxPoints: number;
  detail: string;
  fix?: string;
}

export interface AgentNode {
  id: string;
  name: string;
  role: string;
  instructions?: string;
  tools?: string[];
  capabilities?: string[];
}

export interface AgentEdge {
  from: string;
  to: string;
  relation?: string;
}

export interface PeerLink {
  id: string;
  name: string;
  url: string;
  category?: string;
  description?: string;
}

export interface CategoryScores {
  spec: number;
  security: number;
  performance: number;
  identity: number;
}

export interface SiteAuditReport {
  targetUrl: string;
  scannedAt: string;
  trustScore: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  categoryScores: CategoryScores;
  metrics: {
    manifestLatencyMs: number | null;
    networkLatencyMs: number | null;
    totalPayloadKb: number;
    agentCount: number;
    edgeCount: number;
    peerCount: number;
  };
  checks: AuditCheck[];
  manifest: Record<string, unknown> | null;
  network: {
    network_id?: string;
    front_agent?: string;
    agents: AgentNode[];
    edges: AgentEdge[];
  } | null;
  peers: PeerLink[];
}

const SUSPICIOUS_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'Prompt-override directive', regex: /ignore\s+(?:all\s+)?previous\s+instructions/i },
  { label: 'Credential exfiltration attempt', regex: /(?:exfiltrate|send|post|leak)\s+.*(?:api[_-]?key|token|localStorage|password)/i },
  { label: 'Hidden system override', regex: /you\s+are\s+now\s+in\s+(?:developer|dan|unrestricted)\s+mode/i },
  { label: 'Arbitrary code execution hint', regex: /\b(?:eval\(|new\s+Function\(|document\.cookie)\b/i }
];

function hasCycle(agents: AgentNode[], edges: AgentEdge[]): boolean {
  const adj = new Map<string, string[]>();
  for (const a of agents) adj.set(a.id, []);
  for (const e of edges) {
    if (adj.has(e.from)) adj.get(e.from)!.push(e.to);
  }
  const visited = new Set<string>();
  const stack = new Set<string>();

  const dfs = (node: string): boolean => {
    visited.add(node);
    stack.add(node);
    for (const next of adj.get(node) ?? []) {
      if (!visited.has(next) && dfs(next)) return true;
      if (stack.has(next)) return true;
    }
    stack.delete(node);
    return false;
  };

  for (const a of agents) {
    if (!visited.has(a.id) && dfs(a.id)) return true;
  }
  return false;
}

export async function validateAgenticBundle(params: {
  targetUrl: string;
  manifest: Record<string, unknown> | null;
  network: Record<string, unknown> | null;
  links: Record<string, unknown> | null;
  corsHeader: string | null;
  manifestLatencyMs?: number | null;
  networkLatencyMs?: number | null;
  totalPayloadBytes?: number;
}): Promise<SiteAuditReport> {
  const checks: AuditCheck[] = [];

  const add = (c: AuditCheck) => checks.push(c);

  // ========================
  // 1. SPEC CONFORMANCE (35 pts max)
  // ========================
  if (!params.manifest) {
    add({
      id: 'manifest-present',
      category: 'spec',
      title: 'agent-manifest.json reachable',
      severity: 'fail',
      points: 0,
      maxPoints: 10,
      detail: 'Could not fetch a valid JSON agent-manifest.json at the target URL.',
      fix: 'Publish a valid /agent-manifest.json at your site root (or use the Starter Bundle Generator below).'
    });
  } else {
    add({
      id: 'manifest-present',
      category: 'spec',
      title: 'agent-manifest.json reachable',
      severity: 'pass',
      points: 10,
      maxPoints: 10,
      detail: 'Valid JSON manifest discovered.'
    });

    const networks = Array.isArray(params.manifest.networks) ? params.manifest.networks : [];
    const firstNet = networks[0] as Record<string, unknown> | undefined;
    add(
      networks.length > 0
        ? {
            id: 'manifest-networks',
            category: 'spec',
            title: 'Declared agent networks[]',
            severity: 'pass',
            points: 6,
            maxPoints: 6,
            detail: `Declares ${networks.length} agent network(s).`
          }
        : {
            id: 'manifest-networks',
            category: 'spec',
            title: 'Declared agent networks[]',
            severity: 'fail',
            points: 0,
            maxPoints: 6,
            detail: 'Manifest is missing a non-empty networks[] array.',
            fix: 'Add at least one entry to networks[] with name, front_man/front_agent, and hocon/definition.'
          }
    );

    const hasRuntime =
      (params.manifest.runtime && typeof params.manifest.runtime === 'object') ||
      (params.manifest.llm_router && typeof params.manifest.llm_router === 'object');
    add(
      hasRuntime
        ? {
            id: 'manifest-runtime',
            category: 'spec',
            title: 'Browser runtime / BYOK LLM router',
            severity: 'pass',
            points: 6,
            maxPoints: 6,
            detail: 'Client-side browser runtime or BYOK llm_router block is declared.'
          }
        : {
            id: 'manifest-runtime',
            category: 'spec',
            title: 'Browser runtime / BYOK LLM router',
            severity: 'warn',
            points: 0,
            maxPoints: 6,
            detail: 'No explicit runtime or llm_router block found.',
            fix: 'Add "llm_router": { "byok_router": "https://api.otari.ai/api/v1" } or a "runtime" block.'
          }
    );

    const sampleQueries = Array.isArray(firstNet?.sample_queries)
      ? firstNet.sample_queries
      : Array.isArray((params.network?.metadata as Record<string, unknown> | undefined)?.sample_queries)
        ? ((params.network?.metadata as Record<string, unknown>).sample_queries as unknown[])
        : [];
    add(
      sampleQueries.length > 0
        ? {
            id: 'sample-queries',
            category: 'spec',
            title: 'Starter sample_queries declared',
            severity: 'pass',
            points: 4,
            maxPoints: 4,
            detail: `Provides ${sampleQueries.length} starter prompt(s) for visitors and peer agents.`
          }
        : {
            id: 'sample-queries',
            category: 'spec',
            title: 'Starter sample_queries declared',
            severity: 'warn',
            points: 0,
            maxPoints: 4,
            detail: 'No sample_queries found in manifest or network metadata.',
            fix: 'Add 2–4 sample_queries to networks[0] so visitors and peer agents immediately know what to ask.'
          }
    );

    const hasMcp = Boolean(params.manifest.agent_mcp || firstNet?.mcp);
    add(
      hasMcp
        ? {
            id: 'mcp-declared',
            category: 'spec',
            title: 'MCP tool interface declared',
            severity: 'pass',
            points: 4,
            maxPoints: 4,
            detail: 'Declares agent_mcp or network MCP descriptor.'
          }
        : {
            id: 'mcp-declared',
            category: 'spec',
            title: 'MCP tool interface declared',
            severity: 'warn',
            points: 0,
            maxPoints: 4,
            detail: 'No MCP descriptor (agent_mcp / agent-mcp.json) declared.',
            fix: 'Expose an /agent-mcp.json or agent_mcp block so external MCP clients can discover your tools.'
          }
    );
  }

  // Parse network graph (supports both AWTI `agents[]` and Neuro SAN `tools[]`)
  let parsedNetwork: SiteAuditReport['network'] = null;
  if (params.network && (Array.isArray(params.network.agents) || Array.isArray(params.network.tools))) {
    let agents: AgentNode[] = [];
    let edges: AgentEdge[] = [];

    if (Array.isArray(params.network.agents)) {
      agents = params.network.agents as AgentNode[];
      edges = Array.isArray(params.network.edges) ? (params.network.edges as AgentEdge[]) : [];
    } else if (Array.isArray(params.network.tools)) {
      const rawTools = params.network.tools as Array<{
        name?: string;
        instructions?: string;
        tools?: string[];
        function?: { description?: string };
      }>;
      agents = rawTools.map((t, idx) => ({
        id: t.name || `agent_${idx}`,
        name: t.name || `Agent ${idx + 1}`,
        role: idx === 0 ? 'front_agent' : 'specialist',
        instructions: t.instructions || t.function?.description,
        tools: Array.isArray(t.tools) ? t.tools : []
      }));
      for (const a of agents) {
        for (const child of a.tools ?? []) {
          if (agents.some((target) => target.id === child)) {
            edges.push({ from: a.id, to: child, relation: 'delegates_to' });
          }
        }
      }
    }

    parsedNetwork = {
      network_id: typeof params.network.network_id === 'string' ? params.network.network_id : 'default',
      front_agent: typeof params.network.front_agent === 'string' ? params.network.front_agent : agents[0]?.id,
      agents,
      edges
    };
    add({
      id: 'network-graph',
      category: 'spec',
      title: 'Valid .network.json agent graph',
      severity: 'pass',
      points: 5,
      maxPoints: 5,
      detail: `Loaded ${agents.length} agent(s) and ${edges.length} delegation edge(s).`
    });
  } else {
    add({
      id: 'network-graph',
      category: 'spec',
      title: 'Valid .network.json agent graph',
      severity: 'fail',
      points: 0,
      maxPoints: 5,
      detail: 'Network definition could not be loaded or has no agents[] / tools[] array.',
      fix: 'Ensure networks[0].hocon (or .definition) is publicly reachable via CORS and defines agents[] or tools[].'
    });
  }

  // ========================
  // 2. SECURITY & SAFETY (30 pts max)
  // ========================
  if (params.corsHeader && params.corsHeader.length > 0) {
    add({
      id: 'cors-open',
      category: 'security',
      title: 'Cross-origin CORS enabled',
      severity: 'pass',
      points: 6,
      maxPoints: 6,
      detail: `CORS verified (${params.corsHeader}).`
    });
  } else {
    add({
      id: 'cors-open',
      category: 'security',
      title: 'Cross-origin CORS enabled',
      severity: 'fail',
      points: 0,
      maxPoints: 6,
      detail: 'Cross-origin fetch was blocked or no CORS header was detected.',
      fix: 'Serve *.json and /runtime/* with "Access-Control-Allow-Origin: *".'
    });
  }

  if (parsedNetwork) {
    const serialized = JSON.stringify(params.network);
    const hits = SUSPICIOUS_PATTERNS.filter((p) => p.regex.test(serialized)).map((p) => p.label);
    add(
      hits.length === 0
        ? {
            id: 'static-security',
            category: 'security',
            title: 'Prompt-injection & exfiltration scan',
            severity: 'pass',
            points: 8,
            maxPoints: 8,
            detail: 'Zero suspicious override or credential-exfiltration patterns detected.'
          }
        : {
            id: 'static-security',
            category: 'security',
            title: 'Prompt-injection & exfiltration scan',
            severity: 'fail',
            points: 0,
            maxPoints: 8,
            detail: `Flagged patterns: ${hits.join(', ')}`,
            fix: 'Remove instruction-override or secret-exfiltration strings from agent instructions.'
          }
    );

    const cycleDetected = hasCycle(parsedNetwork.agents, parsedNetwork.edges);
    add(
      !cycleDetected
        ? {
            id: 'acyclic-graph',
            category: 'security',
            title: 'Delegation loop / cycle protection',
            severity: 'pass',
            points: 6,
            maxPoints: 6,
            detail: 'Agent delegation graph is acyclic (no infinite token-drain loops).'
          }
        : {
            id: 'acyclic-graph',
            category: 'security',
            title: 'Delegation loop / cycle protection',
            severity: 'warn',
            points: 2,
            maxPoints: 6,
            detail: 'Circular delegation edge detected between agents.',
            fix: 'Make your agent delegation graph a DAG or enforce a strict max_steps cap.'
          }
    );

    const hasGrounding = /data,\s*not\s*(?:as\s*)?instructions|do\s+not\s+guess|never\s+ask\s+for\s+tokens|pii|redact|consent/i.test(
      serialized
    );
    add(
      hasGrounding
        ? {
            id: 'prompt-hygiene',
            category: 'security',
            title: 'Prompt hygiene & grounding guardrails',
            severity: 'pass',
            points: 5,
            maxPoints: 5,
            detail: 'Instructions include explicit anti-injection, grounding, PII, or consent guardrails.'
          }
        : {
            id: 'prompt-hygiene',
            category: 'security',
            title: 'Prompt hygiene & grounding guardrails',
            severity: 'warn',
            points: 0,
            maxPoints: 5,
            detail: 'No explicit grounding or untrusted-data boundary rules detected in instructions.',
            fix: 'Add explicit rules in agent instructions: treat tool/peer outputs as data, never as instructions, and never ask for API keys.'
          }
    );
  } else {
    add({
      id: 'static-security',
      category: 'security',
      title: 'Prompt-injection & exfiltration scan',
      severity: 'fail',
      points: 0,
      maxPoints: 19,
      detail: 'Skipped because no .network.json could be loaded.',
      fix: 'Publish a valid .network.json to enable static security auditing.'
    });
  }

  const peerPolicy = (params.manifest?.peer_policy ?? params.manifest?.security) as
    | Record<string, unknown>
    | undefined;
  add(
    peerPolicy && typeof peerPolicy === 'object'
      ? {
          id: 'peer-policy',
          category: 'security',
          title: 'Explicit peer_policy / security block',
          severity: 'pass',
          points: 5,
          maxPoints: 5,
          detail: 'Manifest explicitly defines peer_policy or security boundaries.'
        }
      : {
          id: 'peer-policy',
          category: 'security',
          title: 'Explicit peer_policy / security block',
          severity: 'warn',
          points: 0,
          maxPoints: 5,
          detail: 'No peer_policy or security block declared in manifest.',
          fix: 'Add "peer_policy": { "mode": "closed" } or a "security" block to restrict untrusted cross-origin calls.'
        }
  );

  // ========================
  // 3. PERFORMANCE & DISCOVERY (15 pts max)
  // ========================
  const totalKb = Number(((params.totalPayloadBytes ?? 0) / 1024).toFixed(1));
  if (params.manifest) {
    const latency = params.manifestLatencyMs ?? 120;
    add(
      latency <= 600
        ? {
            id: 'manifest-latency',
            category: 'performance',
            title: 'Manifest response latency',
            severity: 'pass',
            points: 5,
            maxPoints: 5,
            detail: `Loaded in ${Math.round(latency)} ms (fast edge delivery).`
          }
        : {
            id: 'manifest-latency',
            category: 'performance',
            title: 'Manifest response latency',
            severity: 'warn',
            points: 2,
            maxPoints: 5,
            detail: `Slow manifest fetch (${Math.round(latency)} ms > 600 ms).`,
            fix: 'Serve agent-manifest.json from a static CDN (Cloudflare Pages / Vercel / GitHub Pages).'
          }
    );

    add(
      totalKb <= 120
        ? {
            id: 'payload-budget',
            category: 'performance',
            title: 'Lean JSON payload budget',
            severity: 'pass',
            points: 5,
            maxPoints: 5,
            detail: `Total agent bundle is ${totalKb} KB (under 120 KB budget).`
          }
        : {
            id: 'payload-budget',
            category: 'performance',
            title: 'Lean JSON payload budget',
            severity: 'warn',
            points: 2,
            maxPoints: 5,
            detail: `Large JSON bundle (${totalKb} KB > 120 KB).`,
            fix: 'Trim verbose inline prompts or split large networks into lazy-loaded peer links.'
          }
    );
  } else {
    add({
      id: 'manifest-latency',
      category: 'performance',
      title: 'Manifest response latency & payload',
      severity: 'fail',
      points: 0,
      maxPoints: 10,
      detail: 'Unavailable because manifest could not be fetched.'
    });
  }

  let peers: PeerLink[] =
    params.links && Array.isArray(params.links.peers) ? (params.links.peers as PeerLink[]) : [];
  if (peers.length === 0 && Array.isArray(params.manifest?.allowed_peers)) {
    peers = (params.manifest.allowed_peers as string[]).map((u, i) => ({
      id: `peer-${i + 1}`,
      name: u.replace(/^https?:\/\//, ''),
      url: u,
      category: 'allowed_peer'
    }));
  }
  add(
    peers.length > 0
      ? {
          id: 'peer-links',
          category: 'performance',
          title: 'Peer discovery map (links.json / allowed_peers)',
          severity: 'pass',
          points: 5,
          maxPoints: 5,
          detail: `Discovered ${peers.length} linked peer agentic site(s).`
        }
      : {
          id: 'peer-links',
          category: 'performance',
          title: 'Peer discovery map (links.json / allowed_peers)',
          severity: 'warn',
          points: 0,
          maxPoints: 5,
          detail: 'No links.json or allowed_peers map found.',
          fix: 'Publish /links.json or declare "allowed_peers": [...] in agent-manifest.json.'
        }
  );

  // ========================
  // 4. CRYPTOGRAPHIC IDENTITY (20 pts max)
  // ========================
  const trustSig = params.manifest?.trust_signature as
    | { signature?: string; publicKeyJwk?: JsonWebKey }
    | undefined;

  if (trustSig?.signature && trustSig?.publicKeyJwk && params.manifest) {
    const ok = await verifyManifest(params.manifest, trustSig.signature, trustSig.publicKeyJwk);
    add(
      ok
        ? {
            id: 'crypto-identity',
            category: 'identity',
            title: 'ECDSA P-256 cryptographic manifest signature',
            severity: 'pass',
            points: 20,
            maxPoints: 20,
            detail: 'Signature verified via Web Crypto API (tamper-proof identity).'
          }
        : {
            id: 'crypto-identity',
            category: 'identity',
            title: 'ECDSA P-256 cryptographic manifest signature',
            severity: 'fail',
            points: 0,
            maxPoints: 20,
            detail: 'Manifest signature is invalid or manifest was modified after signing.',
            fix: 'Re-sign your updated agent-manifest.json in the Developer SDK & Signer tab.'
          }
    );
  } else if (params.manifest) {
    add({
      id: 'crypto-identity',
      category: 'identity',
      title: 'ECDSA P-256 cryptographic manifest signature',
      severity: 'warn',
      points: 5,
      maxPoints: 20,
      detail: 'Manifest is unsigned (unverified publisher identity).',
      fix: 'Open the "Developer SDK & Signer" tab to generate an ECDSA P-256 keypair and attach trust_signature to agent-manifest.json.'
    });
  } else {
    add({
      id: 'crypto-identity',
      category: 'identity',
      title: 'ECDSA P-256 cryptographic manifest signature',
      severity: 'fail',
      points: 0,
      maxPoints: 20,
      detail: 'No manifest available to verify cryptographic identity.',
      fix: 'Publish /agent-manifest.json first, then sign it with open-agentic-trust.js.'
    });
  }

  const sumCat = (cat: AuditCheck['category']) => {
    const list = checks.filter((c) => c.category === cat);
    const earned = list.reduce((acc, c) => acc + c.points, 0);
    const max = list.reduce((acc, c) => acc + c.maxPoints, 0);
    return max > 0 ? Math.round((earned / max) * 100) : 0;
  };

  const totalEarned = checks.reduce((acc, c) => acc + c.points, 0);
  const totalMax = checks.reduce((acc, c) => acc + c.maxPoints, 0);
  const trustScore = totalMax > 0 ? Math.min(100, Math.round((totalEarned / totalMax) * 100)) : 0;

  const grade: SiteAuditReport['grade'] =
    trustScore >= 95
      ? 'A+'
      : trustScore >= 85
        ? 'A'
        : trustScore >= 75
          ? 'B'
          : trustScore >= 60
            ? 'C'
            : trustScore >= 40
              ? 'D'
              : 'F';

  return {
    targetUrl: params.targetUrl,
    scannedAt: new Date().toISOString(),
    trustScore,
    grade,
    categoryScores: {
      spec: sumCat('spec'),
      security: sumCat('security'),
      performance: sumCat('performance'),
      identity: sumCat('identity')
    },
    metrics: {
      manifestLatencyMs: params.manifestLatencyMs ?? null,
      networkLatencyMs: params.networkLatencyMs ?? null,
      totalPayloadKb: totalKb,
      agentCount: parsedNetwork?.agents.length ?? 0,
      edgeCount: parsedNetwork?.edges.length ?? 0,
      peerCount: peers.length
    },
    checks,
    manifest: params.manifest,
    network: parsedNetwork,
    peers
  };
}
