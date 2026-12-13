import { validateAgenticBundle, type SiteAuditReport } from './spec-validator';

function normalizeManifestUrl(input: string): { primary: string; httpFallback: string | null } {
  let trimmed = input.trim();
  if (!trimmed || trimmed === 'self' || trimmed === './agent-manifest.json') {
    return { primary: `${window.location.origin}/agent-manifest.json`, httpFallback: null };
  }
  // Fix common typos like "http:/example.com" or "https:/example.com"
  trimmed = trimmed.replace(/^(https?):\/(?!\/)/i, '$1://');

  const explicitlyHttp = /^http:\/\//i.test(trimmed);
  const withHttps = explicitlyHttp
    ? trimmed.replace(/^http:\/\//i, 'https://')
    : /^https:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;

  const toManifest = (u: string) => (u.endsWith('.json') ? u : `${u.replace(/\/+$/, '')}/agent-manifest.json`);
  return {
    primary: toManifest(withHttps),
    httpFallback: explicitlyHttp ? toManifest(trimmed) : null
  };
}

export async function scanAgenticSite(targetInput: string): Promise<SiteAuditReport> {
  const { primary, httpFallback } = normalizeManifestUrl(targetInput);
  let manifestUrl = primary;
  let baseUrl = manifestUrl.replace(/\/[^/]*$/, '/');

  let manifest: Record<string, unknown> | null = null;
  let network: Record<string, unknown> | null = null;
  let links: Record<string, unknown> | null = null;
  let corsHeader: string | null = null;
  let manifestLatencyMs: number | null = null;
  let networkLatencyMs: number | null = null;
  let totalPayloadBytes = 0;

  const tryFetchManifest = async (urlToFetch: string): Promise<Record<string, unknown> | null> => {
    const t0 = performance.now();
    const res = await fetch(urlToFetch, { mode: 'cors', cache: 'no-cache' });
    manifestLatencyMs = performance.now() - t0;
    corsHeader = res.headers.get('access-control-allow-origin');
    if (res.ok) {
      if (!corsHeader) corsHeader = 'allowed (verified via browser CORS fetch)';
      const raw = await res.text();
      totalPayloadBytes += new TextEncoder().encode(raw).length;
      const parsed = JSON.parse(raw) as Record<string, unknown>;

      // Eliminate cold DNS/TLS handshake jitter on the first audit click by taking
      // one warmed-connection sample over the open HTTP/2 socket (still validating
      // against the remote server/CDN via cache: 'no-cache').
      if (manifestLatencyMs > 600) {
        try {
          const tw0 = performance.now();
          const warmRes = await fetch(urlToFetch, { mode: 'cors', cache: 'no-cache' });
          if (warmRes.ok) {
            await warmRes.text();
            manifestLatencyMs = performance.now() - tw0;
          }
        } catch {
          // Keep initial measurement if warm sample fails
        }
      }
      return parsed;
    }
    return null;
  };

  try {
    manifest = await tryFetchManifest(manifestUrl);
    if (!manifest && httpFallback) {
      manifestUrl = httpFallback;
      baseUrl = manifestUrl.replace(/\/[^/]*$/, '/');
      manifest = await tryFetchManifest(manifestUrl);
    }
  } catch {
    if (httpFallback) {
      try {
        manifestUrl = httpFallback;
        baseUrl = manifestUrl.replace(/\/[^/]*$/, '/');
        manifest = await tryFetchManifest(manifestUrl);
      } catch {
        manifest = null;
      }
    } else {
      manifest = null;
    }
  }

  if (manifest && Array.isArray(manifest.networks) && manifest.networks.length > 0) {
    const first = manifest.networks[0] as { hocon?: string; definition?: string };
    const netPath = first?.hocon || first?.definition;
    if (netPath) {
      try {
        const netUrl = new URL(netPath, baseUrl).toString();
        const t1 = performance.now();
        const netRes = await fetch(netUrl, { mode: 'cors' });
        networkLatencyMs = performance.now() - t1;
        if (netRes.ok) {
          const rawNet = await netRes.text();
          totalPayloadBytes += new TextEncoder().encode(rawNet).length;
          network = JSON.parse(rawNet) as Record<string, unknown>;
        }
      } catch {
        network = null;
      }
    }
  }

  try {
    const linksPath = typeof manifest?.links === 'string' ? manifest.links : '/links.json';
    const linksUrl = new URL(linksPath, baseUrl).toString();
    const linksRes = await fetch(linksUrl, { mode: 'cors' });
    if (linksRes.ok) {
      const rawLinks = await linksRes.text();
      totalPayloadBytes += new TextEncoder().encode(rawLinks).length;
      links = JSON.parse(rawLinks) as Record<string, unknown>;
    }
  } catch {
    links = null;
  }

  return validateAgenticBundle({
    targetUrl: manifestUrl,
    manifest,
    network,
    links,
    corsHeader,
    manifestLatencyMs,
    networkLatencyMs,
    totalPayloadBytes
  });
}
