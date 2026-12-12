import { scanAgenticSite } from './site-scanner';
import type { SiteAuditReport } from './spec-validator';

export interface PeerHopResult {
  peerName: string;
  peerUrl: string;
  reachable: boolean;
  trustScore: number;
  grade: SiteAuditReport['grade'];
  agentCount: number;
  note: string;
}

export interface MultiHopSupplyChainReport {
  supplyChainScore: number;
  crawledCount: number;
  peers: PeerHopResult[];
}

export async function crawlPeerSupplyChain(report: SiteAuditReport): Promise<MultiHopSupplyChainReport> {
  const candidates = report.peers
    .filter((p) => p.url && /^https?:\/\//i.test(p.url) && !p.url.includes('github.com/'))
    .slice(0, 5);

  if (candidates.length === 0) {
    return {
      supplyChainScore: report.trustScore,
      crawledCount: 0,
      peers: []
    };
  }

  const results: PeerHopResult[] = await Promise.all(
    candidates.map(async (peer) => {
      try {
        const peerReport = await scanAgenticSite(peer.url);
        const reachable = Boolean(peerReport.manifest);
        return {
          peerName: peer.name || peer.id,
          peerUrl: peer.url,
          reachable,
          trustScore: peerReport.trustScore,
          grade: peerReport.grade,
          agentCount: peerReport.metrics.agentCount,
          note: reachable
            ? `Verified ${peerReport.metrics.agentCount} agent(s), Spec ${peerReport.categoryScores.spec}%, Security ${peerReport.categoryScores.security}%`
            : 'No reachable agent-manifest.json or blocked by CORS.'
        };
      } catch {
        return {
          peerName: peer.name || peer.id,
          peerUrl: peer.url,
          reachable: false,
          trustScore: 0,
          grade: 'F',
          agentCount: 0,
          note: 'Network error or CORS blocked.'
        };
      }
    })
  );

  const avgPeer = results.reduce((acc, r) => acc + r.trustScore, 0) / results.length;
  const supplyChainScore = Math.round(report.trustScore * 0.6 + avgPeer * 0.4);

  return {
    supplyChainScore,
    crawledCount: results.length,
    peers: results
  };
}
