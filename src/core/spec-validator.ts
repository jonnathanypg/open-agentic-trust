import { verifyManifest } from './crypto-identity';

export type CheckSeverity = 'pass' | 'warn' | 'fail';

export interface AuditCheck {
  id: string;
  category: 'spec' | 'security' | 'cors' | 'identity';
  title: string;
  severity: CheckSeverity;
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

export interface SiteAuditReport {
  targetUrl: string;
  scannedAt: string;
  trustScore: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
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

export async function validateAgenticBundle(params: {
  targetUrl: string;
  manifest: Record<string, unknown> | null;
  network: Record<string, unknown> | null;
  links: Record<string, unknown> | null;
  corsHeader: string | null;
}): Promise<SiteAuditReport> {
  const checks: AuditCheck[] = [];
  let score = 0;

  // 1. Manifest presence & schema checks (35 pts)
  if (!params.manifest) {
    checks.push({
      id: 'manifest-present',
      category: 'spec',
      title: 'agent-manifest.json reachable',
      severity: 'fail',
      detail: 'Could not fetch a valid JSON agent-manifest.json at the target URL.',
      fix: 'Publish a valid /agent-manifest.json at your site root declaring networks[], runtime/llm_router, and CORS headers.'
    });
  } else {
    score += 15;
    checks.push({
      id: 'manifest-present',
      category: 'spec',
      title: 'agent-manifest.json reachable',
      severity: 'pass',
      detail: 'Valid JSON manifest discovered.'
    });

    const networks = Array.isArray(params.manifest.networks) ? params.manifest.networks : [];
    if (networks.length > 0) {
      score += 10;
      checks.push({
        id: 'manifest-networks',
        category: 'spec',
        title: 'Declared agent networks[]',
        severity: 'pass',
        detail: `Declares ${networks.length} agent network(s).`
      });
    } else {
      checks.push({
        id: 'manifest-networks',
        category: 'spec',
        title: 'Declared agent networks[]',
        severity: 'fail',
        detail: 'Manifest is missing a non-empty networks[] array.',
        fix: 'Add at least one entry to networks[] with name, front_man (or front_agent), and hocon/definition pointing to your .network.json.'
      });
    }

    if (
      (params.manifest.runtime && typeof params.manifest.runtime === 'object') ||
      (params.manifest.llm_router && typeof params.manifest.llm_router === 'object')
    ) {
      score += 10;
      checks.push({
        id: 'manifest-runtime',
        category: 'spec',
        title: 'Browser runtime / LLM router declared',
        severity: 'pass',
        detail: 'Client-side browser runtime or BYOK llm_router metadata is present.'
      });
    } else {
      checks.push({
        id: 'manifest-runtime',
        category: 'spec',
        title: 'Browser runtime / LLM router declared',
        severity: 'warn',
        detail: 'No explicit runtime or llm_router block found in agent-manifest.json.',
        fix: 'Add an "llm_router": { "byok_router": "https://api.otari.ai/api/v1" } or "runtime" block so visitors can run your network in-browser.'
      });
    }
  }

  // 2. CORS check (15 pts)
  if (params.corsHeader === '*' || (params.corsHeader && params.corsHeader.length > 0)) {
    score += 15;
    checks.push({
      id: 'cors-open',
      category: 'cors',
      title: 'Cross-origin CORS headers',
      severity: 'pass',
      detail: `Access-Control-Allow-Origin: ${params.corsHeader}`
    });
  } else {
    checks.push({
      id: 'cors-open',
      category: 'cors',
      title: 'Cross-origin CORS headers',
      severity: 'warn',
      detail: 'No Access-Control-Allow-Origin header detected (peer browser runtimes may be blocked).',
      fix: 'Serve *.json and /runtime/* with "Access-Control-Allow-Origin: *" (e.g. via public/_headers on Cloudflare or vercel.json on Vercel).'
    });
  }

  // 3. Network graph & static security audit (30 pts)
  // Supports both AWTI `agents[]` and official Neuro SAN `tools[]` formats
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
    score += 15;
    checks.push({
      id: 'network-graph',
      category: 'spec',
      title: 'Valid .network.json agent graph',
      severity: 'pass',
      detail: `Loaded ${agents.length} agent(s) and ${edges.length} delegation edge(s).`
    });

    // Scan instructions for prompt-injection / exfiltration patterns
    const serialized = JSON.stringify(params.network);
    const hits = SUSPICIOUS_PATTERNS.filter((p) => p.regex.test(serialized)).map((p) => p.label);
    if (hits.length === 0) {
      score += 15;
      checks.push({
        id: 'static-security',
        category: 'security',
        title: 'Static prompt-injection & exfiltration scan',
        severity: 'pass',
        detail: 'Zero suspicious override or credential-exfiltration patterns detected.'
      });
    } else {
      checks.push({
        id: 'static-security',
        category: 'security',
        title: 'Static prompt-injection & exfiltration scan',
        severity: 'fail',
        detail: `Flagged patterns: ${hits.join(', ')}`,
        fix: 'Remove instruction-override or secret-exfiltration strings from agent instructions and wrap untrusted tool outputs as data.'
      });
    }
  } else {
    checks.push({
      id: 'network-graph',
      category: 'spec',
      title: 'Valid .network.json agent graph',
      severity: 'warn',
      detail: 'Network definition could not be loaded or has no agents[] / tools[] array.',
      fix: 'Ensure your manifest networks[0].hocon (or .definition) URL is publicly reachable via CORS and contains a valid agents[] or tools[] graph.'
    });
  }

  // 4. Cryptographic Identity & Peer Links (20 pts)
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
  if (peers.length > 0) {
    score += 10;
    checks.push({
      id: 'peer-links',
      category: 'spec',
      title: 'Peer discovery map (links.json / allowed_peers)',
      severity: 'pass',
      detail: `Discovered ${peers.length} linked peer agentic site(s).`
    });
  } else {
    checks.push({
      id: 'peer-links',
      category: 'spec',
      title: 'Peer discovery map (links.json / allowed_peers)',
      severity: 'warn',
      detail: 'No links.json or allowed_peers map found.',
      fix: 'Publish a /links.json file or declare "allowed_peers": [...] in agent-manifest.json to enable safe peer discovery.'
    });
  }

  const trustSig = params.manifest?.trust_signature as
    | { signature?: string; publicKeyJwk?: JsonWebKey }
    | undefined;
  if (trustSig?.signature && trustSig?.publicKeyJwk && params.manifest) {
    const ok = await verifyManifest(params.manifest, trustSig.signature, trustSig.publicKeyJwk);
    if (ok) {
      score += 10;
      checks.push({
        id: 'crypto-identity',
        category: 'identity',
        title: 'ECDSA P-256 cryptographic manifest signature',
        severity: 'pass',
        detail: 'Signature verified via Web Crypto API.'
      });
    } else {
      checks.push({
        id: 'crypto-identity',
        category: 'identity',
        title: 'ECDSA P-256 cryptographic manifest signature',
        severity: 'fail',
        detail: 'Manifest signature is invalid or manifest was tampered with.',
        fix: 'Re-sign your updated agent-manifest.json using the Developer SDK & Signer tab (ECDSA P-256).'
      });
    }
  } else if (params.manifest) {
    score += 5; // Partial credit for valid unsigned MVP manifest
    checks.push({
      id: 'crypto-identity',
      category: 'identity',
      title: 'ECDSA P-256 cryptographic manifest signature',
      severity: 'warn',
      detail: 'Manifest is unsigned. Sign with open-agentic-trust.js to reach A+ verified identity.',
      fix: 'Open the "Developer SDK & Signer" tab to generate an ECDSA P-256 keypair and attach trust_signature to your agent-manifest.json.'
    });
  } else {
    checks.push({
      id: 'crypto-identity',
      category: 'identity',
      title: 'ECDSA P-256 cryptographic manifest signature',
      severity: 'fail',
      detail: 'No manifest available to verify cryptographic identity.',
      fix: 'Publish /agent-manifest.json first, then sign it with open-agentic-trust.js.'
    });
  }

  const grade: SiteAuditReport['grade'] =
    score >= 95 ? 'A+' : score >= 85 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';

  return {
    targetUrl: params.targetUrl,
    scannedAt: new Date().toISOString(),
    trustScore: Math.min(100, score),
    grade,
    checks,
    manifest: params.manifest,
    network: parsedNetwork,
    peers
  };
}
