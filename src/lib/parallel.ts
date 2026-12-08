// Transformers in parallel (2 or 3 units, same primary, common load), the TypeScript model behind TRIPAR (see tripar.ts).
// Notation of the course: Sn, ucc, uRcc, uXcc per unit; U20 = U1/a the no-load secondary voltage; Z = r + jx the short-circuit
// impedance referred to the secondary (ohm) = (uRcc + j·uXcc)·U20²/Sn; c = I/In the load index of a unit.
// Circuit: each unit is its U20 behind its Z; the common secondary node follows from Millman's theorem:
//   U2 = (Σ U20k·Yk − I2) / ΣY,  Ik = Yk·(U20k − U2),  Y = 1/Z.
// With I2 = 0 the currents are the circulating currents Ic (they exist when the ratios differ and add up to zero); in general
//   Ik = (Yk/ΣY)·I2 + Ick,  Ick = Yk·(U20k − Ubar),  Ubar = Σ U20k·Yk / ΣY   (the no-load voltage of the set).
// Phasors are complex numbers [re, im]. `solveParallel` is the site's model for two units with a load impedance (its tests
// check the textbook properties); `solveWithCurrent` is the same circuit with the load given as a current.
export type Vec = [number, number];
export const cadd = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]];
export const csub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
export const cmul = (a: Vec, b: Vec): Vec => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
export const cdiv = (a: Vec, b: Vec): Vec => {
  const d = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
};
export const cabs = (a: Vec) => Math.hypot(a[0], a[1]);
export const carg = (a: Vec) => Math.atan2(a[1], a[0]);

export interface ParallelUnit {
  Sn: number; // [VA]
  ucc: number; // [pu]
  uRcc: number; // [pu]
  U20: number; // no-load secondary voltage = rated secondary voltage [V]
}

/** Short-circuit impedance referred to the secondary [ohm]. */
export function impedance(u: ParallelUnit): Vec {
  const Zb = (u.U20 * u.U20) / u.Sn;
  return [u.uRcc * Zb, Math.sqrt(Math.max(u.ucc * u.ucc - u.uRcc * u.uRcc, 0)) * Zb];
}
/** Rated secondary current [A]. */
export const ratedCurrent = (u: ParallelUnit) => u.Sn / u.U20;

/** The circuit with the load as a current I2 (referred to the frame of the no-load voltages, which are real). */
export function solveWithCurrent(units: ParallelUnit[], I2: Vec) {
  const Y = units.map((u) => cdiv([1, 0], impedance(u)));
  const sumY = Y.reduce(cadd, [0, 0] as Vec);
  const sumYU = units.reduce((s, u, k) => cadd(s, cmul(Y[k], [u.U20, 0])), [0, 0] as Vec);
  const U2 = cdiv(csub(sumYU, I2), sumY);
  const I = units.map((u, k) => cmul(Y[k], csub([u.U20, 0], U2)));
  return { U2, I, c: I.map((i, k) => cabs(i) / ratedCurrent(units[k])) };
}

/** The no-load voltage of the set (the voltage of the load node with nothing connected). */
export const noLoadVoltage = (units: ParallelUnit[]): Vec => solveWithCurrent(units, [0, 0]).U2;

/** Circulating currents [A] (no load): zero when all the ratios are equal. */
export const circulating = (units: ParallelUnit[]): Vec[] => solveWithCurrent(units, [0, 0]).I;

/** Two units: Ic = (U20A − U20B)/(ZA + ZB), the textbook formula. */
export const circulating2 = (A: ParallelUnit, B: ParallelUnit): Vec =>
  cdiv([A.U20 - B.U20, 0], cadd(impedance(A), impedance(B)));

/**
 * Load of S [VA] at the power factor cosPhi (inductive: the current lags), taken at the voltage |Ubar| and with the angle
 * measured from the no-load voltage of the set: the convention of TRIPAR. Each unit's S is c·Sn, its load at rated voltage.
 */
export function share(units: ParallelUnit[], S: number, cosPhi: number, inductive: boolean) {
  const Ub = noLoadVoltage(units);
  const sin = (inductive ? -1 : 1) * Math.sqrt(Math.max(1 - cosPhi * cosPhi, 0));
  const I2 = cmul(cdiv(Ub, [cabs(Ub), 0]), [(S / cabs(Ub)) * cosPhi, (S / cabs(Ub)) * sin]);
  const r = solveWithCurrent(units, I2);
  return { ...r, I2, S: r.c.map((c, k) => c * units[k].Sn) };
}

/** The largest S [VA] that overloads no unit (bisection on the load: every c(S) ≤ 1 holds on an interval from 0). */
export function maxLoad(units: ParallelUnit[], cosPhi: number, inductive: boolean) {
  const ok = (S: number) => share(units, S, cosPhi, inductive).c.every((c) => c <= 1);
  if (!ok(0)) return { S: 0, c: share(units, 0, cosPhi, inductive).c };
  let lo = 0;
  let hi = 2 * units.reduce((s, u) => s + u.Sn, 0);
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (ok(mid)) lo = mid;
    else hi = mid;
  }
  return { S: lo, c: share(units, lo, cosPhi, inductive).c };
}

// ---- two units with a load impedance (the site's model)
/** Load impedance for `S` [VA] at voltage `U`; inductive → positive reactance. */
export function loadImpedance(S: number, U: number, cosPhi: number, inductive: boolean): Vec {
  const phi = Math.acos(cosPhi);
  const z = (U * U) / S;
  return [z * Math.cos(phi), (inductive ? 1 : -1) * z * Math.sin(phi)];
}

/** Two units, rotated so that U2 is the reference (angle 0). U1 is the primary voltage; U20k = U20·U1/U1n with U1n = U20·a. */
export function solveParallel(A: ParallelUnit, B: ParallelUnit, ZL: Vec) {
  const ZA = impedance(A);
  const ZB = impedance(B);
  const YA = cdiv([1, 0], ZA);
  const YB = cdiv([1, 0], ZB);
  const YL = cdiv([1, 0], ZL);
  const U20A: Vec = [A.U20, 0];
  const U20B: Vec = [B.U20, 0];
  const U2raw = cdiv(cadd(cmul(U20A, YA), cmul(U20B, YB)), cadd(cadd(YA, YB), YL));
  const rot: Vec = [Math.cos(-carg(U2raw)), Math.sin(-carg(U2raw))];
  const IA = cmul(cdiv(csub(U20A, U2raw), ZA), rot);
  const IB = cmul(cdiv(csub(U20B, U2raw), ZB), rot);
  return { U2: cabs(U2raw), IA, IB, I2: cadd(IA, IB), loadA: cabs(IA) / ratedCurrent(A), loadB: cabs(IB) / ratedCurrent(B) };
}
