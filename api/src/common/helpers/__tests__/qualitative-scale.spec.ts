import { qualitativeOf } from '../qualitative-scale';

describe('qualitativeOf (art. 50)', () => {
  it.each([
    [0, 'ED'], [50, 'ED'], [50.4, 'ED'], [51, 'DA'], [68, 'DA'],
    [69, 'DO'], [84, 'DO'], [85, 'DP'], [100, 'DP'],
  ])('%s → %s', (score, code) => {
    expect(qualitativeOf(score)?.code).toBe(code);
  });

  it('solo ED retiene', () => {
    expect(qualitativeOf(50)?.promoted).toBe(false);
    expect(qualitativeOf(51)?.promoted).toBe(true);
  });

  it('sin nota → null', () => {
    expect(qualitativeOf(null)).toBeNull();
  });
});
