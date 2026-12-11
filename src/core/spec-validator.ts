import { verifyManifest } from './crypto-identity';

export type CheckSeverity = 'pass' | 'warn' | 'fail';

export interface AuditCheck {
  id: string;
  category: 'spec' | 'security' | 'cors' | 'identity';
  title: string;
  severity: CheckSeverity;
  detail: string;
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
      detail: 'Could not fetch a valid JSON agent-manifest.json at the target URL.'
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
        detail: 'Manifest is missing a non-empty networks[] array.'
      });
    }

    if (params.manifest.runtime && typeof params.manifest.runtime === 'object') {
      score += 10;
      checks.push({
        id: 'manifest-runtime',
        category: 'spec',
        title: 'Browser runtime declared',
        severity: 'pass',
        detail: 'Client-side browser runtime metadata is present.'
      });
    } else {
      checks.push({
        id: 'manifest-runtime',
        category: 'spec',
        title: 'Browser runtime declared',
        severity: 'warn',
        detail: 'No explicit runtime block found in agent-manifest.json.'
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
      detail: 'No Access-Control-Allow-Origin header detected (peer browser runtimes may be blocked).'
    });
  }

  // 3. Network graph & static security audit (30 pts)
  let parsedNetwork: SiteAuditReport['network'] = null;
  if (params.network && Array.isArray(params.network.agents)) {
    const agents = params.network.agents as AgentNode[];
    const edges = Array.isArray(params.network.edges) ? (params.network.edges as AgentEdge[]) : [];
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
        detail: `Flagged patterns: ${hits.join(', ')}`
      });
    }
  } else {
    checks.push({
      id: 'network-graph',
      category: 'spec',
      title: 'Valid .network.json agent graph',
      severity: 'warn',
      detail: 'Network definition could not be loaded or has no agents[] array.'
    });
  }

  // 4. Cryptographic Identity & Peer Links (20 pts)
  const peers: PeerLink[] =
    params.links && Array.isArray(params.links.peers) ? (params.links.peers as PeerLink[]) : [];
  if (peers.length > 0) {
    score += 10;
    checks.push({
      id: 'peer-links',
      category: 'spec',
      title: 'Peer discovery map (links.json)',
      severity: 'pass',
      detail: `Discovered ${peers.length} linked peer agentic site(s).`
    });
  } else {
    checks.push({
      id: 'peer-links',
      category: 'spec',
      title: 'Peer discovery map (links.json)',
      severity: 'warn',
      detail: 'No links.json peer map found.'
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
        detail: 'Manifest signature is invalid or manifest was tampered with.'
      });
    }
  } else {
    score += 5; // Partial credit for valid unsigned MVP manifest
    checks.push({
      id: 'crypto-identity',
      category: 'identity',
      title: 'ECDSA P-256 cryptographic manifest signature',
      severity: 'warn',
      detail: 'Manifest is unsigned. Sign with open-agentic-trust.js to reach A+ verified identity.'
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
