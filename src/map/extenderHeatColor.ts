type Rgb = readonly [number, number, number];

/**
 * Cool palette for the extender map, distinct from the warm green→red heat map.
 * Weak areas read as deep teal; stronger areas fade to pale cyan.
 */
const EXTENDER_STOPS: readonly { signalDbm: number; rgb: Rgb }[] = [
  { signalDbm: -40, rgb: [186, 230, 247] },
  { signalDbm: -60, rgb: [94, 169, 199] },
  { signalDbm: -67, rgb: [45, 130, 165] },
  { signalDbm: -72, rgb: [30, 90, 130] },
  { signalDbm: -85, rgb: [20, 60, 95] },
];

function toCss([r, g, b]: readonly number[]): string {
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

export function extenderHeatColor(signalDbm: number): string {
  const first = EXTENDER_STOPS[0];
  const last = EXTENDER_STOPS[EXTENDER_STOPS.length - 1];
  if (signalDbm >= first.signalDbm) return toCss(first.rgb);
  if (signalDbm <= last.signalDbm) return toCss(last.rgb);

  for (let i = 0; i < EXTENDER_STOPS.length - 1; i++) {
    const strong = EXTENDER_STOPS[i];
    const weak = EXTENDER_STOPS[i + 1];
    if (signalDbm <= strong.signalDbm && signalDbm >= weak.signalDbm) {
      const t = (strong.signalDbm - signalDbm) / (strong.signalDbm - weak.signalDbm);
      return toCss(strong.rgb.map((channel, k) => channel + (weak.rgb[k] - channel) * t));
    }
  }
  return toCss(last.rgb);
}
