/**
 * AWTI Browser Runtime Runner (public/runtime/runner.js)
 * Loads an Open Agentic Website manifest & network definition and exposes a clean browser API
 * for both human visitors and peer agentic websites.
 */

import { AgenticBrowserEngine } from './engine.js';

export async function bootAgenticSite(manifestUrl = '/agent-manifest.json', options = {}) {
  const manifestRes = await fetch(manifestUrl);
  if (!manifestRes.ok) {
    throw new Error(`Failed to fetch manifest (${manifestRes.status}): ${manifestUrl}`);
  }
  const manifest = await manifestRes.json();
  const primaryNet = manifest.networks?.[0];
  if (!primaryNet?.definition) {
    throw new Error('Manifest does not declare a primary network definition.');
  }

  const netUrl = new URL(primaryNet.definition, new URL(manifestUrl, window.location.origin)).toString();
  const netRes = await fetch(netUrl);
  if (!netRes.ok) {
    throw new Error(`Failed to fetch network definition (${netRes.status}): ${netUrl}`);
  }
  const networkDef = await netRes.json();
  const engine = new AgenticBrowserEngine(networkDef, options);

  return {
    manifest,
    network: networkDef,
    engine,
    ask: (message, context) => engine.runTurn(message, context)
  };
}
