/**
 * agentify.js — Zero-Dependency Universal Open Agentic Web Bridge (MIT)
 * Drop into any HTML/CSS/JS page: <script src="https://<AWTI_HOST>/sdk/agentify.js" defer></script>
 * - Extracts public page metadata, headings, and verified public/legal routes in-browser
 * - Exposes window.__OPEN_AGENTIC_SITE__ for browser-native AI agents
 * - Supports AWTI's 1-click remote install handshake (?awti_install=1 -> postMessage + auto window.close())
 */
(function () {
  if (typeof window === 'undefined' || window.__OPEN_AGENTIC_SITE__) return;

  var origin = window.location.origin;
  var host = window.location.hostname;
  var title = (document.title || host).trim();
  var metaDesc = document.querySelector('meta[name="description"], meta[property="og:description"]');
  var description = metaDesc ? (metaDesc.getAttribute('content') || '').trim() : 'Official site of ' + title;

  var headings = Array.prototype.slice
    .call(document.querySelectorAll('h1, h2'), 0, 8)
    .map(function (el) {
      return (el.textContent || '').replace(/\s+/g, ' ').trim();
    })
    .filter(Boolean);

  var publicRoutes = [origin + '/'];
  var legalRoutes = [];
  Array.prototype.slice.call(document.querySelectorAll('a[href]'), 0, 40).forEach(function (a) {
    try {
      var u = new URL(a.getAttribute('href'), origin);
      if (u.hostname !== host) return;
      var clean = u.origin + u.pathname;
      if (publicRoutes.indexOf(clean) === -1 && publicRoutes.length < 15) {
        publicRoutes.push(clean);
      }
      if (
        /\/(privacy|terms|legal|cookies|gdpr|security|privacidad|terminos)/i.test(u.pathname) &&
        legalRoutes.indexOf(clean) === -1
      ) {
        legalRoutes.push(clean);
      }
    } catch (_e) {}
  });

  window.__OPEN_AGENTIC_SITE__ = {
    spec_version: '0.3',
    mode: 'browser-dom-bridge',
    brand: title,
    description: description,
    headings: headings,
    public_routes: publicRoutes,
    legal_routes: legalRoutes,
    ask: function (prompt) {
      return {
        brand: title,
        verified_routes: publicRoutes,
        legal_routes: legalRoutes,
        note: 'Sanitize prompt via open-agentic-trust.js maskPII() before LLM dispatch.',
        prompt_received: String(prompt || '').slice(0, 200)
      };
    }
  };

  // Handshake with AWTI popup verification tab (?awti_install=1)
  try {
    var params = new URLSearchParams(window.location.search);
    if (params.get('awti_install') === '1' && window.opener) {
      window.opener.postMessage(
        { type: 'AWTI_INSTALL_CONFIRMED', origin: origin, mode: 'browser-bridge' },
        '*'
      );
      setTimeout(function () {
        window.close();
      }, 600);
    }
  } catch (_e) {}
})();
