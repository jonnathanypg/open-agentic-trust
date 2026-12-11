/**
 * open-agentic-trust.js — Zero-Dependency Browser Trust SDK for the Open Agentic Web
 * License: MIT
 * Features:
 *   1. Deterministic Client-Side PII & Secret Masking (maskPII / restorePII)
 *   2. Web Crypto ECDSA P-256 Manifest Signing & Verification (generateIdentity / signManifest / verifyManifest)
 *   3. Verifiable SHA-256 Hash-Chain Audit Receipts (AuditChain)
 */

const PII_RULES = [
  { type: 'API_KEY', regex: /\b(?:sk-[a-zA-Z0-9_-]{16,}|ghp_[a-zA-Z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|otari_[a-zA-Z0-9_-]{12,})\b/g },
  { type: 'BEARER_TOKEN', regex: /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi },
  { type: 'JWT', regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  { type: 'EMAIL', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { type: 'CREDIT_CARD', regex: /\b(?:\d[ -]*?){13,16}\b/g },
  { type: 'PHONE', regex: /(?:\+\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g }
];

export function maskPII(text) {
  const redactions = [];
  let masked = String(text ?? '');
  let counter = 1;

  for (const rule of PII_RULES) {
    masked = masked.replace(rule.regex, (match) => {
      const token = `[REDACTED_${rule.type}_${counter++}]`;
      redactions.push({ token, type: rule.type, original: match });
      return token;
    });
  }

  return { masked, redactions, hasPII: redactions.length > 0 };
}

export function restorePII(maskedText, redactions = []) {
  let restored = String(maskedText ?? '');
  for (const r of redactions) {
    restored = restored.split(r.token).join(r.original);
  }
  return restored;
}

export function canonicalizeJSON(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalizeJSON).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalizeJSON(value[k])).join(',') + '}';
}

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function sha256Hex(input) {
  const data = new TextEncoder().encode(typeof input === 'string' ? input : canonicalizeJSON(input));
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function generateIdentity() {
  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
  const publicKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const privateKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.privateKey);
  const fingerprint = (await sha256Hex(publicKeyJwk)).slice(0, 16);
  return { publicKeyJwk, privateKeyJwk, fingerprint, algorithm: 'ECDSA-P256-SHA256' };
}

export async function signManifest(manifest, privateKeyJwk) {
  const clean = { ...manifest };
  delete clean.trust_signature;
  const privateKey = await crypto.subtle.importKey(
    'jwk',
    privateKeyJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
  const payload = new TextEncoder().encode(canonicalizeJSON(clean));
  const sigBuf = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, payload);
  return bytesToBase64(new Uint8Array(sigBuf));
}

export async function verifyManifest(manifest, signatureB64, publicKeyJwk) {
  try {
    const clean = { ...manifest };
    delete clean.trust_signature;
    const publicKey = await crypto.subtle.importKey(
      'jwk',
      publicKeyJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    const payload = new TextEncoder().encode(canonicalizeJSON(clean));
    const sigBytes = base64ToBytes(signatureB64);
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, publicKey, sigBytes, payload);
  } catch {
    return false;
  }
}

export class AuditChain {
  constructor(initialEntries = []) {
    this.entries = [...initialEntries];
  }

  async append(actor, action, payload) {
    const index = this.entries.length;
    const prevHash = index === 0 ? 'GENESIS' : this.entries[index - 1].hash;
    const timestamp = new Date().toISOString();
    const record = { index, timestamp, actor, action, payload, prevHash };
    const hash = await sha256Hex(record);
    const entry = { ...record, hash };
    this.entries.push(entry);
    return entry;
  }

  async verify() {
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      const expectedPrev = i === 0 ? 'GENESIS' : this.entries[i - 1].hash;
      if (e.prevHash !== expectedPrev) return { valid: false, brokenAt: i };
      const { hash, ...rest } = e;
      const computed = await sha256Hex(rest);
      if (computed !== hash) return { valid: false, brokenAt: i };
    }
    return { valid: true, length: this.entries.length };
  }

  exportReceipt() {
    return {
      protocol: 'open-agentic-trust/v1',
      algorithm: 'SHA-256',
      exportedAt: new Date().toISOString(),
      entries: this.entries
    };
  }
}
