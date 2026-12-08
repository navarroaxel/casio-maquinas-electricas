// DC machines in TypeScript: the same arithmetic as MCC (see mcc.ts), so the tests can compare the listing with it.
// Notation of the course: U terminal voltage, E = KΦ·Ω induced emf, Te = KΦ·Ia, ra armature resistance, rf shunt field resistance,
// rs series field resistance, ΔUb total brush drop, Prot rotational losses, Padd additional losses. Written independently of the
// course site's models (dc-machine.ts, series-motor.ts) so that agreeing with them is a real check.
export const rpmToRadS = (rpm: number) => (rpm * 2 * Math.PI) / 60;
export const radSToRpm = (w: number) => (w * 60) / (2 * Math.PI);

export interface ShuntMachine {
  U: number;
  ra: number;
  rf: number;
  dUb: number;
  Prot: number;
  Padd: number;
}

/** Shunt motor at a point: the current is the line current (`kind` "line") or the armature current ("armature"). */
export function shuntMotor(m: ShuntMachine, kind: "line" | "armature", current: number, rpm: number) {
  const If = m.U / m.rf;
  const Ia = kind === "line" ? current - If : current;
  const I = Ia + If;
  const E = m.U - Ia * m.ra - m.dUb;
  const w = rpmToRadS(rpm);
  const Pem = E * Ia;
  const Pshaft = Pem - m.Prot - m.Padd;
  return { If, Ia, I, E, Kphi: E / w, Pin: m.U * I, Pem, Pshaft, Te: Pem / w, Tshaft: Pshaft / w, eta: Pshaft / (m.U * I), PcuA: m.ra * Ia * Ia, Pfield: m.U * If, Pbrush: m.dUb * Ia };
}

/** Same field (Φ constant), another armature current and an extra resistance Rad in series with the armature: E ∝ n. */
export function otherPoint(m: ShuntMachine, base: { Ia: number; E: number; rpm: number }, Ia2: number, Rad: number) {
  const E = m.U - m.dUb - Ia2 * (m.ra + Rad);
  const Kphi = base.E / rpmToRadS(base.rpm);
  const Pem = E * Ia2;
  const Pshaft = Pem - m.Prot - m.Padd;
  const I = Ia2 + m.U / m.rf;
  return { E, rpm: (base.rpm * E) / base.E, Te: Kphi * Ia2, Pem, Pshaft, I, eta: Pshaft / (m.U * I) };
}

/** Armature voltage changed to U2 with the field current constant. Constant torque keeps Ia; constant power keeps Pem = E·Ia
 *  (smaller root of ra·Ia² − (U2 − ΔUb)·Ia + Pem = 0; undefined when the motor cannot give that power). */
export function reducedVoltage(m: ShuntMachine, base: { Ia: number; E: number; rpm: number }, U2: number, keep: "torque" | "power") {
  const V = U2 - m.dUb;
  let Ia2 = base.Ia;
  if (keep === "power") {
    const Pem = base.E * base.Ia;
    if (m.ra === 0) Ia2 = Pem / V;
    else {
      const disc = V * V - 4 * m.ra * Pem;
      if (disc < 0) return undefined;
      Ia2 = (V - Math.sqrt(disc)) / (2 * m.ra);
    }
  }
  const E = U2 - Ia2 * m.ra - m.dUb;
  return { Ia: Ia2, E, rpm: (base.rpm * E) / base.E, Te: (base.E / rpmToRadS(base.rpm)) * Ia2 };
}

/** Starting: E = 0, so the armature current is (U − ΔUb)/(ra + Rarr). */
export function starting(m: ShuntMachine, IaMax: number) {
  const V = m.U - m.dUb;
  return { IaDirect: V / m.ra, Rarr: Math.max(0, V / IaMax - m.ra) };
}

/** Series motor (unsaturated field, E = k·Ia·Ω, T = k·Ia²) with R = ra + rs: k from the rated point. */
export function seriesMotor(U: number, R: number, IaRated: number, rpmRated: number) {
  const k = (U - R * IaRated) / (IaRated * rpmToRadS(rpmRated));
  const atIa = (Ia: number) => {
    const w = (U - R * Ia) / (k * Ia);
    return { k, Ia, E: U - R * Ia, rpm: radSToRpm(w), T: k * Ia * Ia, Pem: k * Ia * Ia * w, omega: w };
  };
  return { k, atIa, atTorque: (T: number) => atIa(Math.sqrt(T / k)) };
}

/** Compound generator: the emf at terminal voltage U and load current I. Long shunt: the series field carries Ia; short shunt: I. */
export function compoundGenerator(kind: "long" | "short" | "shunt", g: { U: number; I: number; ra: number; rs: number; rd: number; dUb: number }) {
  const rs = kind === "shunt" ? 0 : g.rs;
  const Ifd = kind === "short" ? (g.U + g.I * rs) / g.rd : g.U / g.rd;
  const Ia = g.I + Ifd;
  const E = kind === "short" ? g.U + g.I * rs + Ia * g.ra + g.dUb : g.U + Ia * (g.ra + rs) + g.dUb;
  return { E, Ia, Ifd, Ifs: kind === "short" ? g.I : Ia };
}
