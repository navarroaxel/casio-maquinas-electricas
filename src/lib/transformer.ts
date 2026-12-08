// The single-phase transformer in TypeScript: the same arithmetic as TRAFO1 (see trafo1.ts), so the tests can compare the listing
// with it. Per unit with the bases Sn, Un, In = Sn/Un, Zb = Un²/Sn; φ > 0 is an inductive load.
export interface Transformer {
  Sn: number; // [VA]
  U1n: number;
  U2n: number;
}
export type Side = 1 | 2;
const Un = (t: Transformer, side: Side) => (side === 1 ? t.U1n : t.U2n);
const In = (t: Transformer, side: Side) => t.Sn / Un(t, side);
export const Zb = (t: Transformer, side: Side) => Un(t, side) ** 2 / t.Sn;

/** No-load test; the readings are brought to Un with P ∝ U² and I ∝ U. */
export function openCircuit(t: Transformer, test: { U0: number; I0: number; P0: number; side: Side }) {
  const k = Un(t, test.side) / test.U0;
  const P0n = test.P0 * k * k;
  const I0n = test.I0 * k;
  const Gp = P0n / t.Sn;
  const Y0 = I0n / In(t, test.side);
  const Bm = Math.sqrt(Y0 * Y0 - Gp * Gp);
  return { P0n, I0n, Gp, Bm, Y0, cosPhi0: Gp / Y0, Rp: Zb(t, test.side) / Gp, Xm: Zb(t, test.side) / Bm };
}

/** Short-circuit test; the readings are brought to In with Pcc ∝ I² and Ucc ∝ I. */
export function shortCircuit(t: Transformer, test: { Ucc: number; Icc: number; Pcc: number; side: Side }) {
  const k = In(t, test.side) / test.Icc;
  const ucc = (test.Ucc * k) / Un(t, test.side);
  const uRcc = (test.Pcc * k * k) / t.Sn;
  const uXcc = Math.sqrt(ucc * ucc - uRcc * uRcc);
  const z = Zb(t, test.side);
  return { ucc, uRcc, uXcc, cosPhicc: uRcc / ucc, PccN: test.Pcc * k * k, re: uRcc * z, xe: uXcc * z };
}

/** Exact regulation Δ = |(re·c + cos φ) + j(xe·c + sen φ)| − 1 */
export const regulation = (re: number, xe: number, c: number, phi: number) => Math.hypot(re * c + Math.cos(phi), xe * c + Math.sin(phi)) - 1;

/** η = c·cos φ / (c·cos φ + Pcc·c² + P0), all in pu */
export const efficiency = (c: number, cosPhi: number, P0: number, Pcc: number) => (c * cosPhi) / (c * cosPhi + Pcc * c * c + P0);
export const cMaxEfficiency = (P0: number, Pcc: number) => Math.sqrt(P0 / Pcc);

/** ηmax, its c and cos φ known: there Pcu = Pfe, so η = c·cos φ / (c·cos φ + 2·P0). */
export function fromMaxEfficiency(etaMax: number, c: number, cosPhi: number) {
  const P0 = (c * cosPhi * (1 / etaMax - 1)) / 2;
  return { P0, Pcc: P0 / (c * c) };
}

/** Two efficiencies at two loads: P0 + c²·Pcc = c·cos φ·(1/η − 1) for each. */
export function fromTwoEfficiencies(p1: { c: number; cosPhi: number; eta: number }, p2: { c: number; cosPhi: number; eta: number }) {
  const loss = (p: { c: number; cosPhi: number; eta: number }) => p.c * p.cosPhi * (1 / p.eta - 1);
  const Pcc = (loss(p1) - loss(p2)) / (p1.c ** 2 - p2.c ** 2);
  return { P0: loss(p1) - p1.c ** 2 * Pcc, Pcc };
}

/** The load index c for a given regulation: z²·c² + 2·(re·cos φ + xe·sen φ)·c + 1 − (1 + Δ)² = 0, the positive root. */
export function cForRegulation(re: number, xe: number, delta: number, phi: number) {
  const z2 = re * re + xe * xe;
  const b = re * Math.cos(phi) + xe * Math.sin(phi);
  const disc = b * b - z2 * (1 - (1 + delta) ** 2);
  return disc < 0 ? undefined : (Math.sqrt(disc) - b) / z2;
}
