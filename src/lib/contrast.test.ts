import { describe, it, expect } from 'vitest';
import { contrastRatio } from './contrast';

describe('contrastRatio', () => {
  it('returns 21 for black on white', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
  });
  it('returns 1 for identical colors', () => {
    expect(contrastRatio('#e27844', '#e27844')).toBeCloseTo(1, 1);
  });
  it('fails WCAG AA (4.5) for brand orange on white body text', () => {
    expect(contrastRatio('#e27844', '#ffffff')).toBeLessThan(4.5);
  });
  it('passes WCAG AA (4.5) for brand red on white', () => {
    expect(contrastRatio('#65181e', '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });
});
