import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { sha256 } from '../src/lib/sha256';
import { findPii, isAadhaar, maskPii } from '../src/lib/pii';
import { seal, unseal } from '../src/lib/vault';

describe('sha256', () => {
  it('matches node crypto at every padding boundary', () => {
    for (const n of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000]) {
      const s = 'क'.repeat(Math.floor(n / 3)) + 'a'.repeat(n % 3);
      expect(sha256(s)).toBe(createHash('sha256').update(s).digest('hex'));
    }
  });
});

describe('PII', () => {
  it('checks the Aadhaar checksum, in both numeral systems', () => {
    expect(isAadhaar('2341 2341 2346')).toBe(true);
    expect(isAadhaar('2341 2341 2347')).toBe(false);
    expect(isAadhaar('२३४१ २३४१ २३४६')).toBe(true);
  });
  it('masks and restores exactly', () => {
    const t = 'PAN ABCPE1234F, mobile 9876543210, Aadhaar 2341 2341 2346, A/c no. 123456789012, a.b@nic.in';
    const m = maskPii(t);
    expect(m.count).toBe(5);
    for (const v of ['ABCPE1234F', '9876543210', '2341 2341 2346', '123456789012', 'a.b@nic.in']) expect(m.masked).not.toContain(v);
    expect(m.restore(m.masked)).toBe(t);
  });
  it('ignores amounts, dates and letter numbers', () => expect(findPii('₹12,34,567 on 12.05.2026 vide 1234/2026 dated 01/01/2026')).toEqual([]));
});

describe('vault', () => {
  it('round-trips and rejects a wrong PIN or tampering', async () => {
    const s = await seal('हस्ताक्षर', 'pin-1234');
    expect(await unseal(s, 'pin-1234')).toBe('हस्ताक्षर');
    await expect(unseal(s, 'nope')).rejects.toThrow(/PIN/);
    await expect(unseal({ ...s, iter: 1 }, 'pin-1234')).rejects.toThrow(/Unsupported/);
    await expect(unseal({ ...s, iter: 1e12 }, 'pin-1234')).rejects.toThrow(/Unsupported/);
  });
});
