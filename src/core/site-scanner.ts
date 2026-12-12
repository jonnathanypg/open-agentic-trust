import { validateAgenticBundle, type SiteAuditReport } from './spec-validator';

function normalizeManifestUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed || trimmed === 'self' || trimmed === './agent-manifest.json') {
    return `${window.location.origin}/agent-manifest.json`;
  }
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (withProto.endsWith('.json')) return withProto;
  return `${withProto.replace(/\/+$/, '')}/agent-manifest.json`;
}

export async function scanAgenticSite(targetInput: string): Promise<SiteAuditReport> {
  const manifestUrl = normalizeManifestUrl(targetInput);
  const baseUrl = manifestUrl.replace(/\/[^/]*$/, '/');

  let manifest: Record<string, unknown> | null = null;
  let network: Record<string, unknown> | null = null;
  let links: Record<string, unknown> | null = null;
  let corsHeader: string | null = null;

  try {
    const res = await fetch(manifestUrl, { mode: 'cors' });
    corsHeader = res.headers.get('access-control-allow-origin');
    if (res.ok) {
      // If a cross-origin CORS fetch succeeded in the browser, CORS is allowed even if
      // Access-Control-Allow-Origin is not exposed via Access-Control-Expose-Headers.
      if (!corsHeader) corsHeader = 'allowed (verified via browser CORS fetch)';
      manifest = (await res.json()) as Record<string, unknown>;
    }
  } catch {
    manifest = null;
  }

  // Fetch primary network definition if declared (supports both `hocon` and `definition`)
  if (manifest && Array.isArray(manifest.networks) && manifest.networks.length > 0) {
    const first = manifest.networks[0] as { hocon?: string; definition?: string };
    const netPath = first?.hocon || first?.definition;
    if (netPath) {
      try {
        const netUrl = new URL(netPath, baseUrl).toString();
        const netRes = await fetch(netUrl, { mode: 'cors' });
        if (netRes.ok) {
          network = (await netRes.json()) as Record<string, unknown>;
        }
      } catch {
        network = null;
      }
    }
  }

  // Fetch links.json if declared or at root
  try {
    const linksPath = typeof manifest?.links === 'string' ? manifest.links : '/links.json';
    const linksUrl = new URL(linksPath, baseUrl).toString();
    const linksRes = await fetch(linksUrl, { mode: 'cors' });
    if (linksRes.ok) {
      links = (await linksRes.json()) as Record<string, unknown>;
    }
  } catch {
    links = null;
  }

  return validateAgenticBundle({
    targetUrl: manifestUrl,
    manifest,
    network,
    links,
    corsHeader
  });
}
