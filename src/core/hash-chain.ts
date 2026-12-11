import { sha256Hex } from './crypto-identity';

export interface AuditEntry {
  index: number;
  timestamp: string;
  actor: string;
  action: string;
  payload: unknown;
  prevHash: string;
  hash: string;
}

export interface AuditVerificationResult {
  valid: boolean;
  length: number;
  brokenAt?: number;
}

export class AuditChain {
  private entries: AuditEntry[];

  constructor(initialEntries: AuditEntry[] = []) {
    this.entries = [...initialEntries];
  }

  getEntries(): AuditEntry[] {
    return [...this.entries];
  }

  async append(actor: string, action: string, payload: unknown): Promise<AuditEntry> {
    const index = this.entries.length;
    const prevHash = index === 0 ? 'GENESIS' : this.entries[index - 1].hash;
    const timestamp = new Date().toISOString();
    const record = { index, timestamp, actor, action, payload, prevHash };
    const hash = await sha256Hex(record);
    const entry: AuditEntry = { ...record, hash };
    this.entries.push(entry);
    return entry;
  }

  async verify(): Promise<AuditVerificationResult> {
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      const expectedPrev = i === 0 ? 'GENESIS' : this.entries[i - 1].hash;
      if (e.prevHash !== expectedPrev) {
        return { valid: false, length: this.entries.length, brokenAt: i };
      }
      const { hash, ...rest } = e;
      const computed = await sha256Hex(rest);
      if (computed !== hash) {
        return { valid: false, length: this.entries.length, brokenAt: i };
      }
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
