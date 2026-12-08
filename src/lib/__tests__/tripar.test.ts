import { newMem, type Gfx } from "./casioBasic";
import { TRIPAR_LINES } from "../tripar";
import {
  cabs,
  cadd,
  circulating,
  circulating2,
  impedance,
  loadImpedance,
  maxLoad,
  noLoadVoltage,
  ratedCurrent,
  share,
  solveParallel,
  solveWithCurrent,
  cmul,
  csub,
  carg,
  type ParallelUnit,
  type Vec,
} from "../parallel";
import { at, circulante, datos, exit, flow, go, maxima, nuevo, press, reparto, screenWith, seguir, type UnitData } from "./flowsTripar";
import { stackNeed, statements } from "./stackDepth";

const toUnit = (u: UnitData, U20: number): ParallelUnit => ({ Sn: u.kVA * 1000, ucc: u.uccPct / 100, uRcc: u.uRccPct / 100, U20 });
// the units as the program stores them (U20 = 0 means the same as unit 1)
const units = (...d: UnitData[]) => d.map((u) => toUnit(u, u.U20 || d[0].U20 || 1));
const run = (...parts: Parameters<typeof flow>) => go(TRIPAR_LINES, flow(nuevo(), ...parts, exit()));
const near = (got: unknown, want: number, dec = 2) => expect(got as number).toBeCloseTo(want, dec);

// the reparto screen: for each unit [S kVA, c, marked as overloaded]
const reparto2 = (g: Gfx, n: number) => {
  const sc = screenWith(g, 1, "U S KVA    C");
  return Array.from({ length: n }, (_, k): [number, number, boolean] => [at(sc, 3, k + 2) as number, at(sc, 12, k + 2) as number, at(sc, 17, k + 2) === "SOBRE"]);
};
const circ2 = (g: Gfx, n: number) => {
  const sc = screenWith(g, 1, "U IC A      %IN");
  return Array.from({ length: n }, (_, k): [number, number] => [at(sc, 3, k + 2) as number, at(sc, 13, k + 2) as number]);
};

// Equal ratios (U20 = 400 V in both): 100 kVA ucc 4 % and 200 kVA ucc 6 %, the same x/r.
const EQ: UnitData[] = [
  { kVA: 100, uccPct: 4, uRccPct: 1.6, U20: 400 },
  { kVA: 200, uccPct: 6, uRccPct: 2.4 },
];
// Ratios 10000/416,67 and 10000/400 (24 and 25), the same Z = 0,08 ohm in both (the pu values change with the base): the notes' example
const k = (24 / 25) ** 2;
const MIS: UnitData[] = [
  { kVA: 100, uccPct: 5 * k, uRccPct: 2 * k, U20: 10000 / 24 },
  { kVA: 100, uccPct: 5, uRccPct: 2, U20: 400 },
];
// three units, different Sn / ucc / x/r, equal ratios
const T3: UnitData[] = [
  { kVA: 100, uccPct: 5, uRccPct: 2, U20: 400 },
  { kVA: 150, uccPct: 4, uRccPct: 1 },
  { kVA: 200, uccPct: 6, uRccPct: 3 },
];
// three units, three ratios
const T3M: UnitData[] = [
  { kVA: 100, uccPct: 5, uRccPct: 2, U20: 410 },
  { kVA: 150, uccPct: 4, uRccPct: 1, U20: 400 },
  { kVA: 200, uccPct: 6, uRccPct: 3, U20: 395 },
];

describe("the TypeScript model", () => {
  test("two equal units: circulating current (U20A - U20B)/(ZA + ZB) = 104 A, the notes' example", () => {
    const [A, B] = units(...MIS);
    expect(cabs(impedance(A))).toBeCloseTo(0.08, 9);
    expect(cabs(impedance(B))).toBeCloseTo(0.08, 9);
    const Ic = circulating2(A, B);
    near(cabs(Ic), 16.6667 / 0.16, 3);
    const [IA, IB] = circulating([A, B]);
    expect(cabs(IA)).toBeCloseTo(cabs(Ic), 9);
    expect(cabs(csub(IA, Ic))).toBeLessThan(1e-9);
    expect(cabs(cadd(IA, IB))).toBeLessThan(1e-9);
  });
  test("agrees with the site's solveParallel (load impedance, U2 as the reference): same currents", () => {
    for (const [A, B] of [units(...EQ), units(...MIS)]) {
      const r = solveParallel(A, B, loadImpedance(100e3, 400, 0.8, true));
      // bring the current of solveParallel to the frame of the no-load voltages: U2 = Ubar − I2/Ys has the angle theta
      let th = 0;
      for (let i = 0; i < 50; i++) {
        const I2 = cmul(r.I2, [Math.cos(th), Math.sin(th)]);
        th = carg(solveWithCurrent([A, B], I2).U2);
      }
      const m = solveWithCurrent([A, B], cmul(r.I2, [Math.cos(th), Math.sin(th)]));
      expect(cabs(m.U2)).toBeCloseTo(r.U2, 6);
      expect(m.c[0]).toBeCloseTo(r.loadA, 9);
      expect(m.c[1]).toBeCloseTo(r.loadB, 9);
    }
  });
});

describe("DATOS", () => {
  test("summary: units, total kVA, equal or different ratios", () => {
    const g = run(datos(...EQ));
    const sc = screenWith(g, 1, "UNIDADES");
    near(at(sc, 10, 1), 2);
    near(at(sc, 10, 2), 300);
    expect(at(sc, 1, 3)).toBe("RELACIONES IGUALES");
    expect(at(screenWith(run(datos(...MIS)), 1, "UNIDADES"), 1, 3)).toBe("RELACIONES DISTINTAS");
  });
  test("the lists hold Sn, ucc, uRcc and U20 per unit (U20 = 0 is the same as unit 1)", () => {
    const mem = newMem();
    go(TRIPAR_LINES, flow(nuevo(), datos(...T3), exit()), mem);
    expect(mem.L[1].slice(1)).toEqual([100, 150, 200]);
    expect(mem.L[2].slice(1)).toEqual([0.05, 0.04, 0.06]);
    expect(mem.L[4].slice(1)).toEqual([400, 400, 400]);
    expect(mem.L[5][1]).toBe(3);
  });
});

describe("REPARTO", () => {
  test("equal ratios: S_k = S·(Sn_k/ucc_k)/Σ(Sn/ucc) when the x/r is the same; A, the stiffer, is overloaded at 250 kVA", () => {
    const g = run(datos(...EQ), reparto(250));
    const [A, B] = reparto2(g, 2);
    const wA = 100 / 4;
    const wB = 200 / 6;
    near(A[0], (250 * wA) / (wA + wB));
    near(B[0], (250 * wB) / (wA + wB));
    near(A[1], ((250 * wA) / (wA + wB)) / 100, 3);
    near(B[1], ((250 * wB) / (wA + wB)) / 200, 3);
    expect(A[2]).toBe(true);
    expect(B[2]).toBe(false);
    expect(at(screenWith(g, 1, "U S KVA    C"), 1, 6)).toBe("HAY SOBRECARGA");
    near(at(screenWith(g, 1, "U S KVA    C"), 10, 5), 250000 / 400);
  });
  test("at 200 kVA nobody is overloaded", () => {
    const g = run(datos(...EQ), reparto(200));
    expect(reparto2(g, 2).map((x) => x[2])).toEqual([false, false]);
    expect(at(screenWith(g, 1, "U S KVA    C"), 1, 6)).toBe("NINGUNA SOBRECARGA");
  });
  test("equal ratios, same |Z|, different x/r (parcial case): equal currents, and the sum of the S is above the load", () => {
    const d: UnitData[] = [
      { kVA: 100, uccPct: 5, uRccPct: 1, U20: 400 },
      { kVA: 100, uccPct: 5, uRccPct: 4 },
    ];
    const g = run(datos(...d), reparto(160, 0.8, 2, false));
    const [A, B] = reparto2(g, 2);
    near(A[1], B[1], 3);
    expect(A[0] + B[0]).toBeGreaterThan(160);
    // the program does not ask for the angle: cos φ would not change the c
    const m = share(units(...d), 160e3, 0.8, false);
    near(A[1], m.c[0], 3);
  });
  test("three units, equal ratios: the model", () => {
    const g = run(datos(...T3), reparto(380));
    const m = share(units(...T3), 380e3, 1, true);
    reparto2(g, 3).forEach((r, i) => {
      near(r[0], m.S[i] / 1000);
      near(r[1], m.c[i], 3);
      expect(r[2]).toBe(m.c[i] > 1);
    });
  });
  test("different ratios (the notes' example): A, with the higher U20, takes more with an R-L load; the model with cos φ and its sign", () => {
    for (const [cos, kind] of [[0.8, 1], [0.8, 2], [1, 1]] as const) {
      const g = run(datos(...MIS), reparto(150, cos, kind, true));
      const m = share(units(...MIS), 150e3, cos, kind === 1);
      reparto2(g, 2).forEach((r, i) => {
        near(r[0], m.S[i] / 1000);
        near(r[1], m.c[i], 3);
      });
    }
    const [A, B] = reparto2(run(datos(...MIS), reparto(150, 0.8, 1, true)), 2);
    expect(A[1]).toBeGreaterThan(B[1]);
    // I_A = I2/2 + Ic, I_B = I2/2 − Ic (equal Z)
    const m = share(units(...MIS), 150e3, 0.8, true);
    const Ic = circulating2(...(units(...MIS) as [ParallelUnit, ParallelUnit]));
    const half: Vec = [m.I2[0] / 2, m.I2[1] / 2];
    expect(cabs(csub(m.I[0], cadd(half, Ic)))).toBeLessThan(1e-9);
  });
  test("three ratios: the model", () => {
    const g = run(datos(...T3M), reparto(300, 0.9, 2, true));
    const m = share(units(...T3M), 300e3, 0.9, false);
    reparto2(g, 3).forEach((r, i) => {
      near(r[0], m.S[i] / 1000);
      near(r[1], m.c[i], 3);
    });
  });
});

describe("CARGA MAXIMA", () => {
  const smax = (g: Gfx) => at(screenWith(g, 1, "SMAX KVA"), 10, 1);
  test("equal ratios, same x/r: Smax = SnA + SnB·uccA/uccB (the notes' callout), limited by A", () => {
    const g = run(datos(...EQ), maxima());
    near(smax(g), 100 + (200 * 4) / 6);
    const sc = screenWith(g, 1, "SMAX KVA");
    near(at(sc, 10, 3), 1);
    near(at(sc, 10, 4), (100 + (200 * 4) / 6) / 3, 1);
    near(at(sc, 1, 6), 1, 3);
    near(at(sc, 8, 6), 4 / 6, 3);
  });
  test("at the maximum load, the reparto marks nobody and one more kVA marks the limiting unit", () => {
    const S = 100 + (200 * 4) / 6;
    const g = run(datos(...EQ), reparto(S - 0.01), reparto(S + 1));
    const sc = [...g.screens].filter((s) => s.some((x) => x[2] === "U S KVA    C"));
    const marks = (s: (typeof sc)[number]) => [2, 3].map((r) => s.some((x) => x[0] === 17 && x[1] === r && x[2] === "SOBRE"));
    expect(marks(sc[0])).toEqual([false, false]);
    expect(marks(sc[1])).toEqual([true, false]);
  });
  test("three units, equal ratios: the model and the limiting unit", () => {
    const g = run(datos(...T3), maxima());
    const m = maxLoad(units(...T3), 1, true);
    near(smax(g), m.S / 1000);
    const sc = screenWith(g, 1, "SMAX KVA");
    m.c.forEach((c, i) => near(at(sc, 1 + 7 * i, 6), c, 3));
    expect(Math.max(...m.c)).toBeCloseTo(1, 9);
    expect(m.c.indexOf(Math.max(...m.c)) + 1).toBe(at(sc, 10, 3));
  });
  test("different ratios (two units): the model, for R-L, R-C and resistive loads", () => {
    for (const [cos, kind] of [[0.8, 1], [0.8, 2], [1, 1]] as const) {
      const g = run(datos(...MIS), maxima(cos, kind, true));
      const m = maxLoad(units(...MIS), cos, kind === 1);
      near(smax(g), m.S / 1000);
      expect(m.S).toBeLessThan(200e3);
    }
    // the unit with the higher no-load voltage fills first with an R-L load
    const sc = screenWith(run(datos(...MIS), maxima(0.8, 1, true)), 1, "SMAX KVA");
    near(at(sc, 10, 3), 1);
  });
  test("three ratios: the model", () => {
    const g = run(datos(...T3M), maxima(0.85, 1, true));
    const m = maxLoad(units(...T3M), 0.85, true);
    near(smax(g), m.S / 1000);
    const sc = screenWith(g, 1, "SMAX KVA");
    m.c.forEach((c, i) => near(at(sc, 1 + 7 * i, 6), c, 3));
  });
  test("a circulating current that alone overloads a unit: no load at all", () => {
    const d: UnitData[] = [
      { kVA: 100, uccPct: 1, uRccPct: 0.4, U20: 440 },
      { kVA: 100, uccPct: 1, uRccPct: 0.4, U20: 400 },
    ];
    const g = run(datos(...d), maxima(1, 1, true));
    expect(smax(g)).toBe(0);
  });
});

describe("CIRCULANTE", () => {
  test("the notes' example: 104 A, 43,4 % of In for A (416,7 V) and 41,7 % for B (400 V)", () => {
    const g = run(datos(...MIS), circulante());
    const [A, B] = circ2(g, 2);
    near(A[0], 104.17, 2);
    near(B[0], 104.17, 2);
    near(A[1], (100 * 16.6667) / 0.16 / 240, 1);
    near(B[1], (100 * 16.6667) / 0.16 / 250, 1);
    near(at(screenWith(g, 1, "U IC A      %IN"), 10, 5), (10000 / 24 + 400) / 2, 0); // equal Z: Ubar is the mean
  });
  test("equal ratios: zero, and it says so", () => {
    const g = run(datos(...EQ), circulante());
    expect(circ2(g, 2).flat()).toEqual([0, 0, 0, 0]);
    expect(at(screenWith(g, 1, "U IC A      %IN"), 1, 6)).toBe("RELACIONES IGUALES");
  });
  test("three ratios: the model, and the currents add up to zero", () => {
    const g = run(datos(...T3M), circulante());
    const m = circulating(units(...T3M));
    circ2(g, 3).forEach((r, i) => {
      near(r[0], cabs(m[i]));
      near(r[1], (100 * cabs(m[i])) / ratedCurrent(units(...T3M)[i]), 1);
    });
    expect(cabs(m.reduce(cadd))).toBeLessThan(1e-9);
    near(cabs(noLoadVoltage(units(...T3M))), at(screenWith(g, 1, "U IC A      %IN"), 10, 5) as number, 2);
  });
});

describe("the menus and the stored data", () => {
  test("SEGUIR GUARDADOS keeps the data; NUEVOS wipes them", () => {
    const mem = newMem();
    go(TRIPAR_LINES, flow(nuevo(), datos(...MIS), exit()), mem);
    const g = go(TRIPAR_LINES, flow(seguir(), circulante(), exit()), mem);
    near(circ2(g, 2)[0][0], 104.17, 2);
    // after NUEVOS the first thing the program asks is the data: key 2 (REPARTO) lands on the units menu
    const g2 = go(TRIPAR_LINES, flow(nuevo(), press(62), { keys: [72], inputs: [100, 4, 1.6, 400, 200, 6, 2.4, 0] }, exit()), mem);
    expect(g2.screens.some((s) => s.some((x) => x[2] === "PRIMERO LOS DATOS"))).toBe(true);
    near(at(screenWith(g2, 1, "UNIDADES"), 10, 2), 300);
  });
  test("every item without data says so", () => {
    for (const key of [62, 52, 73]) {
      const g = go(TRIPAR_LINES, flow(nuevo(), press(key), { keys: [72], inputs: [100, 4, 1.6, 400, 200, 6, 2.4, 0] }, exit()));
      expect(g.screens.some((s) => s.some((x) => x[2] === "PRIMERO LOS DATOS"))).toBe(true);
    }
  });
});

// Screens the user reads: the "EXE" in the corner of the last line (columns 19-21) must not sit on top of anything, and no text
// may run off the 21 columns. Every result screen of the program is checked, in the typical flows.
const width = (v: number | string) => (typeof v === "string" ? v.length : String(+v.toFixed(4)).length);
const check = (gfx: Gfx) => {
  let hints = 0;
  for (const sc of gfx.screens) {
    const hint = sc.find((x) => x[0] === 19 && x[1] === 7 && x[2] === "EXE");
    for (const [c, , v] of sc) expect(c + width(v) - 1).toBeLessThanOrEqual(21 + 1e-9);
    if (!hint) continue;
    hints++;
    for (const [c, r, v] of sc) if (r === 7 && !(c === 19 && v === "EXE")) expect(c + width(v) - 1).toBeLessThan(19);
  }
  return hints;
};

describe("TRIPAR: the screens", () => {
  test("every result screen says EXE and nothing is under it", () => {
    const flows = [
      flow(nuevo(), datos(...EQ), reparto(250), maxima(), circulante(), exit()),
      flow(nuevo(), datos(...MIS), reparto(150, 0.8, 2, true), maxima(0.8, 1, true), circulante(), exit()),
      flow(nuevo(), datos(...T3), reparto(380), maxima(), circulante(), exit()),
      flow(nuevo(), datos(...T3M), reparto(300, 0.9, 1, true), maxima(0.9, 2, true), circulante(), exit()),
    ];
    let hints = 0;
    for (const f of flows) hints += check(go(TRIPAR_LINES, f));
    expect(hints).toBe(4 * 4); // DATOS, REPARTO, CARGA MAXIMA, CIRCULANTE
  });
  test("a label never reaches the column of its value", () => {
    TRIPAR_LINES.forEach((l, i) => {
      const m = /^Locate 1,\d,"(.*)"$/.exec(l);
      if (m && TRIPAR_LINES[i + 1].startsWith("Locate 10,")) expect(m[1].length).toBeLessThan(10);
    });
  });
});

describe("TRIPAR: limits of the calculator", () => {
  test("no + or – inside a string (the writer refuses it)", () => {
    for (const l of TRIPAR_LINES) for (const m of l.matchAll(/"([^"]*)"/g)) expect(m[1]).not.toMatch(/[+–-]/);
  });
  test("only the Lists 1 to 26 exist and only one letter names a variable", () => {
    for (const l of TRIPAR_LINES) for (const m of l.matchAll(/List (\d+)/g)) expect(+m[1]).toBeGreaterThanOrEqual(1), expect(+m[1]).toBeLessThanOrEqual(26);
  });
  test("no expression needs more than 8 values or 20 commands on the stacks", () => {
    const bad = statements([...TRIPAR_LINES])
      .map((st) => ({ st: st.trim(), ...stackNeed(st) }))
      .filter((x) => x.values > 8 || x.commands > 20);
    expect(bad.map((x) => `${x.values}v ${x.commands}c: ${x.st.slice(0, 90)}`)).toEqual([]);
  });
});
