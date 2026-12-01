import { CryptoRandomSource } from './crypto-random-source.adapter';

describe('CryptoRandomSource', () => {
  it('returns numbers in [0, 1) that vary', () => {
    const random = new CryptoRandomSource();
    const values = Array.from({ length: 200 }, () => random.next());
    expect(values.every((value) => value >= 0 && value < 1)).toBe(true);
    expect(new Set(values).size).toBeGreaterThan(190);
  });
});
