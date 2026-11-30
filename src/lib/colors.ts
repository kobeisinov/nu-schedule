// Muted hues; actual color is built in CSS from --h so both themes stay readable.
const HUES = [212, 152, 28, 340, 262, 188, 48, 0, 118, 296];

export function hueFor(code: string, order: string[]): number {
  const i = order.indexOf(code);
  return HUES[(i < 0 ? 0 : i) % HUES.length];
}
