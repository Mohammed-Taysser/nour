import { toPositiveInt } from '../params';

describe('toPositiveInt', () => {
  it('accepts positive whole numbers', () => {
    expect(toPositiveInt('1')).toBe(1);
    expect(toPositiveInt('6236')).toBe(6236);
    expect(toPositiveInt(['42', '7'])).toBe(42);
  });

  it('rejects anything else', () => {
    for (const bad of [undefined, '', ' ', 'abc', '0', '-3', '1.5', '2:255', '1e3', '99999999999999999999']) {
      expect(toPositiveInt(bad)).toBeNull();
    }
  });
});
