import { examDurationMinutes } from './exam-duration';

const minutes = (duration: number, size: number, total: number) => examDurationMinutes(duration, size, total).getOrThrow();

describe('examDurationMinutes — escala do tempo da prova (pendência do AGENT.md)', () => {
  it('25 of 25 with 30 minutes is the profile time, no scaling', () => {
    expect(minutes(30, 25, 25)).toBe(30);
  });
  it('25 of 65 with 90 minutes rounds 34,6 up to 35', () => {
    expect(minutes(90, 25, 65)).toBe(35);
  });
  it('65 of 65 with 90 minutes is 90', () => {
    expect(minutes(90, 65, 65)).toBe(90);
  });
  it('1 of 65 with 90 minutes rounds 1,38 up to 2', () => {
    expect(minutes(90, 1, 65)).toBe(2);
  });
  it('an exact division does not add one minute (30 x 10 / 25 = 12)', () => {
    expect(minutes(30, 10, 25)).toBe(12);
  });
  it('never returns less than 1 minute for a valid input', () => {
    expect(minutes(1, 1, 1000)).toBe(1);
  });
  it('is exact with huge numbers (no floating point error)', () => {
    // 9007199254740991 x 3 / 4 = 6755399441055743,25 -> 6755399441055744
    expect(minutes(9007199254740991, 3, 4)).toBe(6755399441055744);
  });
  it.each([
    [0, 25, 25],
    [30, 0, 25],
    [30, 25, 0],
    [-30, 25, 25],
    [30, 2.5, 25],
    [30, 26, 25],
  ])('rejects duration %s, size %s, total %s', (duration, size, total) => {
    const result = examDurationMinutes(duration, size, total);
    expect(result.isErr() && result.error.code).toBe('INVALID_DURATION_INPUT');
  });
});
