/**
 * AWTI Browser Runtime Engine (public/runtime/engine.js)
 * Executes Open Agentic Web .network.json graphs 100% client-side in the browser.
 * Integrates PII redaction and SHA-256 hash-chain receipts via open-agentic-trust.js.
 */

import { maskPII, AuditChain } from '/sdk/open-agentic-trust.js';

export class AgenticBrowserEngine {
  constructor(networkDef, options = {}) {
    this.network = networkDef;
    this.llmCall = options.llmCall || null;
    this.auditChain = new AuditChain();
  }

  getFrontAgent() {
    const frontId = this.network.front_agent;
    return this.network.agents.find((a) => a.id === frontId) || this.network.agents[0];
  }

  getAgent(id) {
    return this.network.agents.find((a) => a.id === id) || null;
  }

  async runTurn(userMessage, context = {}) {
    const frontAgent = this.getFrontAgent();
    const pii = maskPII(userMessage);

    await this.auditChain.append('privacy_guard', 'sanitize_inbound', {
      hasPII: pii.hasPII,
      redactionCount: pii.redactions.length,
      sanitizedPreview: pii.masked.slice(0, 120)
    });

    const delegatedTo = [];
    const lower = pii.masked.toLowerCase();
    if (lower.includes('sign') || lower.includes('verify') || lower.includes('trust') || lower.includes('identity')) {
      delegatedTo.push('trust_verifier');
    }
    if (pii.hasPII || lower.includes('pii') || lower.includes('privacy') || lower.includes('mask')) {
      delegatedTo.push('privacy_guard');
    }
    if (lower.includes('peer') || lower.includes('http') || lower.includes('site') || lower.includes('audit')) {
      delegatedTo.push('peer_negotiator');
    }
    if (delegatedTo.length === 0) {
      delegatedTo.push('trust_verifier');
    }

    let reply;
    if (typeof this.llmCall === 'function') {
      const systemPrompt = [
        frontAgent.instructions,
        `Active specialist agents consulted: ${delegatedTo.join(', ')}.`,
        context.auditSummary ? `Current scanned site context:\n${context.auditSummary}` : ''
      ]
        .filter(Boolean)
        .join('\n\n');

      reply = await this.llmCall({
        system: systemPrompt,
        user: pii.masked
      });
    } else {
      reply =
        `[AWTI Deterministic Browser Runtime — No API Key Mode]\n` +
        `• Front Agent: ${frontAgent.name}\n` +
        `• Delegated to: ${delegatedTo.join(', ')}\n` +
        `• PII Shield: ${pii.hasPII ? `Blocked ${pii.redactions.length} sensitive item(s) before dispatch` : 'Clean payload (0 PII detected)'}\n` +
        `• Sanitized Input: "${pii.masked}"\n` +
        `Tip: Configure Mozilla Otari or any OpenAI-compatible key in LLM Settings for live LLM reasoning.`;
    }

    const entry = await this.auditChain.append(frontAgent.id, 'agent_response', {
      delegatedTo,
      responsePreview: reply.slice(0, 160)
    });

    return {
      frontAgent: frontAgent.id,
      delegatedTo,
      pii,
      reply,
      auditEntry: entry,
      chainLength: this.auditChain.entries.length
    };
  }
}
