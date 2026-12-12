/**
 * Cloudflare Worker for AWTI (open-agentic-trust)
 * - Serves static Open Agentic Web assets from ./dist with open CORS headers
 * - Provides a secure, secret-backed /api/demo-chat endpoint with IP rate limiting (5 turns / 24h per IP)
 *   Set in Cloudflare Dashboard -> Settings -> Variables and Secrets:
 *     DEMO_LLM_API_KEY  (Secret)
 *     DEMO_LLM_BASE_URL (optional, default: https://api.openai.com/v1)
 *     DEMO_LLM_MODEL    (optional, default: gpt-5-nano)
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
};

const MAX_TURNS_PER_IP_24H = 7;

async function checkAndIncrementIpQuota(request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const cache = caches.default;
  const cacheKey = new Request(`https://awti-ratelimit.internal/ip/${encodeURIComponent(ip)}`);
  const existing = await cache.match(cacheKey);
  const count = existing ? Number(await existing.text()) : 0;

  if (count >= MAX_TURNS_PER_IP_24H) {
    return { allowed: false, count };
  }

  const next = count + 1;
  await cache.put(
    cacheKey,
    new Response(String(next), {
      headers: { 'Cache-Control': 'public, max-age=86400' }
    })
  );
  return { allowed: true, count: next };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === '/api/demo-chat' && request.method === 'POST') {
      if (!env.DEMO_LLM_API_KEY) {
        return new Response(
          JSON.stringify({ error: 'DEMO_KEY_NOT_CONFIGURED' }),
          { status: 503, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
        );
      }

      const quota = await checkAndIncrementIpQuota(request);
      if (!quota.allowed) {
        return new Response(
          JSON.stringify({ error: 'DEMO_LIMIT_REACHED', limit: MAX_TURNS_PER_IP_24H }),
          { status: 429, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
        );
      }

      try {
        const body = await request.json();
        const messages = Array.isArray(body?.messages) ? body.messages.slice(-6) : [];
        const baseUrl = (env.DEMO_LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
        const model = env.DEMO_LLM_MODEL || 'gpt-5-nano';

        const upstream = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.DEMO_LLM_API_KEY}`
          },
          body: JSON.stringify({
            model,
            messages,
            max_completion_tokens: 350
          })
        });

        const text = await upstream.text();
        return new Response(text, {
          status: upstream.status,
          headers: { 'Content-Type': 'application/json', ...CORS_HEADERS }
        });
      } catch (err) {
        return new Response(
          JSON.stringify({ error: String(err) }),
          { status: 500, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
        );
      }
    }

    const assetResponse = await env.ASSETS.fetch(request);
    const headers = new Headers(assetResponse.headers);
    headers.set('Access-Control-Allow-Origin', '*');
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers
    });
  }
};
