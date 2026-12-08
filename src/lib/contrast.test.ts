import { describe, it, expect } from 'vitest';
import { contrastRatio } from './contrast';
// Single source of truth for the brand hex values: import straight from
// the Tailwind config instead of re-hardcoding separate hex literals here,
// so that when the real GIMP-picked grey values eventually replace the
// placeholders, these tests automatically check the real pairings instead
// of silently testing stale hex codes.
import tailwindConfig from '../../tailwind.config.mjs';

const { 'brand-orange': orange, 'brand-red': red, 'brand-grey-dark': greyDark, 'brand-grey-light': greyLight } =
  tailwindConfig.theme.extend.colors;
const white = '#ffffff';

describe('contrastRatio', () => {
  it('returns 21 for black on white', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
  });
  it('returns 1 for identical colors', () => {
    expect(contrastRatio(orange, orange)).toBeCloseTo(1, 1);
  });
  it('fails WCAG AA (4.5) for brand orange on white body text', () => {
    expect(contrastRatio(orange, white)).toBeLessThan(4.5);
  });
  it('passes WCAG AA (4.5) for brand red on white', () => {
    expect(contrastRatio(red, white)).toBeGreaterThanOrEqual(4.5);
  });
  it('passes WCAG AA (4.5) for brand-grey-dark on white (most-used body text color)', () => {
    expect(contrastRatio(greyDark, white)).toBeGreaterThanOrEqual(4.5);
  });
  it('passes WCAG AA (4.5) for brand-grey-dark on brand-grey-light (e.g. the footer)', () => {
    expect(contrastRatio(greyDark, greyLight)).toBeGreaterThanOrEqual(4.5);
  });
  it('passes WCAG AA (4.5) for brand-red on brand-grey-light', () => {
    expect(contrastRatio(red, greyLight)).toBeGreaterThanOrEqual(4.5);
  });
});
