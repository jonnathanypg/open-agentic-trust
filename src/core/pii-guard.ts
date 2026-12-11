export interface PIIRedaction {
  token: string;
  type: 'API_KEY' | 'BEARER_TOKEN' | 'JWT' | 'EMAIL' | 'CREDIT_CARD' | 'PHONE';
  original: string;
}

export interface PIIMaskResult {
  masked: string;
  redactions: PIIRedaction[];
  hasPII: boolean;
}

const PII_RULES: Array<{ type: PIIRedaction['type']; regex: RegExp }> = [
  {
    type: 'API_KEY',
    regex: /\b(?:sk-[a-zA-Z0-9_-]{16,}|ghp_[a-zA-Z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|otari_[a-zA-Z0-9_-]{12,})\b/g
  },
  {
    type: 'BEARER_TOKEN',
    regex: /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi
  },
  {
    type: 'JWT',
    regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g
  },
  {
    type: 'EMAIL',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g
  },
  {
    type: 'CREDIT_CARD',
    regex: /\b(?:\d[ -]*?){13,16}\b/g
  },
  {
    type: 'PHONE',
    regex: /(?:\+\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g
  }
];

export function maskPII(text: string): PIIMaskResult {
  const redactions: PIIRedaction[] = [];
  let masked = text;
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

export function restorePII(maskedText: string, redactions: PIIRedaction[]): string {
  let restored = maskedText;
  for (const r of redactions) {
    restored = restored.split(r.token).join(r.original);
  }
  return restored;
}
