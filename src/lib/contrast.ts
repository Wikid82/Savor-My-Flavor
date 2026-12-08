/**
 * WCAG 2.x contrast-ratio calculation.
 *
 * See https://www.w3.org/TR/WCAG21/#dfn-contrast-ratio
 */

/** Converts a 3- or 6-digit hex color string to [r, g, b] in the 0-255 range. */
function hexToRgb(hex: string): [number, number, number] {
  let normalized = hex.replace('#', '');
  if (normalized.length === 3) {
    normalized = normalized
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const intVal = parseInt(normalized, 16);
  const r = (intVal >> 16) & 255;
  const g = (intVal >> 8) & 255;
  const b = intVal & 255;
  return [r, g, b];
}

/** Linearizes a single sRGB channel (0-255) per the WCAG relative-luminance formula. */
function linearizeChannel(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Computes the relative luminance of a hex color per WCAG. */
function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  const [rLin, gLin, bLin] = [linearizeChannel(r), linearizeChannel(g), linearizeChannel(b)];
  return 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
}

/**
 * Computes the WCAG contrast ratio between two colors, given as hex strings
 * (e.g. "#ffffff"). Returns a value between 1 and 21.
 */
export function contrastRatio(hex1: string, hex2: string): number {
  const l1 = relativeLuminance(hex1);
  const l2 = relativeLuminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
