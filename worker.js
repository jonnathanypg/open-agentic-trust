/**
 * Cloudflare Worker for AWTI (open-agentic-trust)
 * - Serves static Open Agentic Web assets from ./dist with open CORS headers
 * - Provides a secure, secret-backed /api/demo-chat endpoint (never exposes DEMO_LLM_API_KEY to browsers)
 *   Set secrets in Cloudflare Dashboard -> Settings -> Variables and Secrets:
 *     DEMO_LLM_API_KEY  (Secret)
 *     DEMO_LLM_BASE_URL (optional, default: https://api.otari.ai/api/v1)
 *     DEMO_LLM_MODEL    (optional, default: gpt-4o-mini)
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
};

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

      try {
        const body = await request.json();
        const messages = Array.isArray(body?.messages) ? body.messages.slice(-8) : [];
        const baseUrl = (env.DEMO_LLM_BASE_URL || 'https://api.otari.ai/api/v1').replace(/\/+$/, '');
        const model = env.DEMO_LLM_MODEL || 'gpt-4o-mini';

        const upstream = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.DEMO_LLM_API_KEY}`
          },
          body: JSON.stringify({
            model,
            messages,
            temperature: 0.2,
            max_tokens: 450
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

    // Serve static assets from ./dist with open CORS headers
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
