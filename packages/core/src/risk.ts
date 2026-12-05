export type Level = 'SAFE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export interface Finding { id: string; score: number; detail: string; check: string }
export interface Report {
  format: 'EVM' | 'EIP-712' | 'Solana' | 'Unknown';
  action: string;
  coverage: 'recognized' | 'partial';
  riskScore: number;
  riskLevel: Level;
  plainEnglishSummary: string;
  decoded: Record<string, string>;
  ruleIds: string[];
  safetyChecklist: string[];
  findings: Finding[];
}
export interface Options {
  now?: number; // Unix seconds at inspection time
  hugeAllowance?: string; // raw units, per user's policy
  deadlineDays?: number;
  trustedSpenders?: readonly string[];
  expectedVerifier?: string;
}
export const MAX256 = (1n << 256n) - 1n;
export const MAX160 = (1n << 160n) - 1n;
export const PERMIT2 = '0x000000000022d473030f116ddee9f6b43ac78ba3';
export const addressPattern = /^0x[\da-f]{40}$/i;
export function address(v: unknown): string {
  if (typeof v !== 'string' || !addressPattern.test(v)) throw Error('Expected a 20-byte EVM address.');
  return v.toLowerCase();
}
export function uint(v: unknown, bits = 256): bigint {
  if (typeof v === 'number' && !Number.isSafeInteger(v)) throw Error('Quote large integers in JSON to preserve precision.');
  if (!['string','number','bigint'].includes(typeof v) || !/^(?:\d{1,78}|0x[\da-f]{1,64})$/i.test(String(v))) throw Error('Invalid unsigned integer.');
  const n = BigInt(String(v));
  if (n >= 1n << BigInt(bits)) throw Error('Integer exceeds field width.');
  return n;
}
export function record(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error('Expected a JSON object.');
  return v as Record<string, unknown>;
}
export function list(v: unknown, max = 256): unknown[] {
  if (!Array.isArray(v) || v.length > max) throw Error('Invalid or oversized array.');
  return v;
}
export class Inspection {
  readonly findings: Finding[] = [];
  readonly decoded: Record<string, string> = {};
  format: Report['format'] = 'Unknown';
  action = 'Unrecognized payload';
  summary = '';
  partial = false;
  constructor(readonly options: Options) {}
  flag(id: string, score: number, detail: string, check: string) {
    if (!this.findings.some(f => f.id === id)) this.findings.push({id, score, detail, check});
  }
  incomplete(message: string) {
    this.partial = true;
    this.flag('INPUT.INCOMPLETE', 55, message, 'Obtain the complete decoded request before signing.');
  }
  addressRisk(value: string) {
    if (/^0x0{40}$|^0x0{36}dead$/i.test(value)) this.flag('ADDRESS.BURN', 78, 'The destination is a zero or burn address.', 'Confirm the destination and whether the action is reversible.');
  }
  allowance(spender: string, amount: bigint, max = MAX256) {
    this.decoded.spender = spender;
    this.decoded.amount = amount.toString();
    this.addressRisk(spender);
    if (amount === 0n) return;
    const trusted = this.options.trustedSpenders?.some(s => s.toLowerCase() === spender);
    if (trusted) this.decoded.trustedSpender = 'Matches your local allowlist';
    this.flag(trusted ? 'APPROVAL.TRUSTED' : 'APPROVAL.GRANT', trusted ? 15 : 45,
      'This spender can move tokens up to the stated allowance.', 'Confirm the spender, token contract and raw amount.');
    if (amount === max || amount >= uint(this.options.hugeAllowance ?? (1n << 128n))) {
      this.flag('APPROVAL.UNLIMITED', 92, 'This grants an unlimited or exceptionally large allowance.', 'Request a spending cap close to the intended payment.');
    }
  }
  deadline(value: bigint, key = 'deadline') {
    this.decoded[key] = value.toString();
    const now = BigInt(this.options.now ?? Math.floor(Date.now()/1000));
    if (value > now + BigInt(this.options.deadlineDays ?? 365) * 86400n)
      this.flag('TIME.LONG', 70, 'The authorization extends beyond the configured time window.', 'Choose a shorter expiry and check its time in your wallet.');
    else if (value <= now)
      this.flag('TIME.PAST', 35, 'A timestamp is already at or before the inspection time.', 'Confirm the timestamp and the contract’s expiration semantics.');
  }
  finish(): Report {
    const sorted = [...this.findings].sort((a,b) => b.score-a.score);
    const score = sorted[0]?.score ?? 0;
    return {format:this.format, action:this.action, coverage:this.partial ? 'partial' : 'recognized',
      riskScore:score, riskLevel:score >= 90 ? 'CRITICAL' : score >= 65 ? 'HIGH' : score >= 35 ? 'MEDIUM' : score ? 'LOW' : 'SAFE',
      plainEnglishSummary: [this.summary, sorted[0]?.detail].filter(Boolean).join(' '),
      decoded:this.decoded, findings:sorted, ruleIds:sorted.map(f=>f.id),
      safetyChecklist:[...new Set([...sorted.map(f=>f.check), 'Compare the network, contract and accounts with the request in your wallet.'])]};
  }
}
