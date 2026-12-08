import { newMem } from "./casioBasic";
import { TRAFO1_LINES } from "../trafo1";
import { cForRegulation, cMaxEfficiency, efficiency, fromMaxEfficiency, fromTwoEfficiencies, openCircuit, regulation, shortCircuit, type Transformer } from "../transformer";
import { KEY, cParaReg, carga, cc, desdeEtaMax, dosRend, exit, flow, go, nuevo, placa, press, rendMax, seguir, shown, typed, vacio } from "./flows";

const run = (...parts: Parameters<typeof flow>) => go(TRAFO1_LINES, flow(nuevo(), ...parts, exit()));
// the display rounds to 2 decimals (4 for the pu values)
const near = (got: number | undefined, want: number, dec = 2) => expect(got).toBeCloseTo(want, dec);
const deg = (cos: number, kind = 1) => (kind === 1 ? 1 : -1) * Math.acos(cos);

// Data of past exams (the same as the site's tests of the transformer).
// 1500 kVA 15000/3000 V, short-circuit on the LV side at 460 A (not the rated 500 A): ucc 7,5 %, uRcc 2,5 %.
const T1: Transformer = { Sn: 1.5e6, U1n: 15000, U2n: 3000 };
// 500 kVA 10000/1000 V: Isc(Un) = 625 A (ucc 8 %), cos φcc 0,313, I0 = 2 A, ηmax at c = 0,8.
const T2: Transformer = { Sn: 5e5, U1n: 10000, U2n: 1000 };

describe("PLACA", () => {
  test("I1n, I2n and the turns ratio", () => {
    const g = run(placa(1500, 15000, 3000));
    near(shown(g, "I1N A"), 100);
    near(shown(g, "I2N A"), 500);
    near(shown(g, "U1N/U2N"), 5, 4);
  });
});

describe("ENSAYO CORTOCIRC", () => {
  test("1500 kVA, 207 V at 460 A on the LV side: brought to the rated current", () => {
    const g = run(placa(1500, 15000, 3000), cc(2, [207, 460, 31740]));
    const m = shortCircuit(T1, { Ucc: 207, Icc: 460, Pcc: 31740, side: 2 });
    near(shown(g, "UCC %"), 7.5);
    near(shown(g, "URCC %"), 2.5);
    near(shown(g, "UXCC %"), m.uXcc * 100);
    near(shown(g, "COS FICC"), m.cosPhicc, 4);
    near(shown(g, "PCC W"), m.PccN, 1);
    near(shown(g, "RE OHM"), m.re, 4);
    near(shown(g, "XE OHM"), m.xe, 4);
  });
  test("Icc = 0 means the rated current, and the HV side gives the same pu values", () => {
    const sc = shortCircuit(T1, { Ucc: 1125, Icc: 100, Pcc: 37500, side: 1 }); // 7,5 % and 2,5 % on the HV side
    const g = run(placa(1500, 15000, 3000), cc(1, [1125, 0, 37500]));
    near(shown(g, "UCC %"), sc.ucc * 100);
    near(shown(g, "URCC %"), 2.5);
    near(shown(g, "RE OHM"), sc.re, 4); // referred to the HV side
  });
  test("ucc and Pcc in %", () => {
    const g = run(placa(500, 3300, 500), cc(3, [10, 1.5]));
    near(shown(g, "UXCC %"), Math.sqrt(100 - 2.25));
  });
});

describe("ENSAYO VACIO", () => {
  test("500 kVA 10000/1000 V, I0 = 2 A at the rated voltage", () => {
    const P0 = 0.8 ** 2 * 0.08 * 0.313 * 5e5;
    const g = run(placa(500, 10000, 1000), vacio(1, [0, 2, P0]));
    const m = openCircuit(T2, { U0: 10000, I0: 2, P0, side: 1 });
    near(shown(g, "P0 W"), P0, 1);
    near(shown(g, "I0 A"), 2);
    near(shown(g, "GP PU"), m.Gp, 4);
    near(shown(g, "BM PU"), m.Bm, 4);
    near(shown(g, "COS FI0"), m.cosPhi0, 4);
    near(shown(g, "RP OHM"), m.Rp);
    near(shown(g, "XM OHM"), m.Xm);
  });
  test("a test at half the rated voltage is brought to Un (P ∝ U², I ∝ U)", () => {
    const m = openCircuit(T2, { U0: 5000, I0: 0.9, P0: 2000, side: 1 });
    const g = run(placa(500, 10000, 1000), vacio(1, [5000, 0.9, 2000]));
    near(shown(g, "P0 W"), m.P0n, 1);
    near(shown(g, "I0 A"), m.I0n);
  });
  test("P0 and I0 in %", () => {
    const g = run(placa(500, 10000, 1000), vacio(3, [1.6, 4]));
    near(shown(g, "GP PU"), 0.016, 4);
    near(shown(g, "BM PU"), Math.sqrt(0.04 ** 2 - 0.016 ** 2), 4);
  });
});

describe("CARGA", () => {
  test("ηmax = 97 % at c = 3/4, cos φ = 1, ucc = 10 %: Δ at cos φ = 0,8 inductive and the efficiency", () => {
    const { P0, Pcc } = fromMaxEfficiency(0.97, 0.75, 1);
    const xe = Math.sqrt(0.1 ** 2 - Pcc ** 2);
    const g = run(placa(500, 3300, 500), desdeEtaMax(97, 0.75, 1, 10), carga(1, 0.8));
    const delta = regulation(Pcc, xe, 1, deg(0.8));
    near(shown(g, "DELTA %"), delta * 100);
    near(shown(g, "U2 V"), 500 / (1 + delta));
    near(shown(g, "I2 A"), 1000);
    near(shown(g, "P2 W"), 0.8 * 5e5, 0);
    near(shown(g, "ETA %"), efficiency(1, 0.8, P0, Pcc) * 100);
    near(shown(g, "PFE W"), P0 * 5e5, 1);
    near(shown(g, "PCU W"), Pcc * 5e5, 1);
  });
  test("a capacitive load can raise the secondary voltage (Δ < 0)", () => {
    const g = run(placa(500, 3300, 500), cc(3, [8, 1.5]), vacio(3, [0.5, 3]), carga(1, 0.8, 2));
    expect(shown(g, "DELTA %")!).toBeLessThan(0);
    near(shown(g, "DELTA %"), regulation(0.015, Math.sqrt(0.08 ** 2 - 0.015 ** 2), 1, deg(0.8, 2)) * 100);
  });
});

describe("REND MAXIMO", () => {
  test("500 kVA problem: ηmax at c = 0,8", () => {
    const uRcc = 0.08 * 0.313;
    const P0 = 0.8 ** 2 * uRcc;
    const g = run(placa(500, 10000, 1000), vacio(3, [P0 * 100, 4]), cc(3, [8, uRcc * 100]), rendMax(0.9));
    near(shown(g, "C OPT"), cMaxEfficiency(P0, uRcc), 4);
    near(shown(g, "ETAMAX %"), efficiency(0.8, 0.9, P0, uRcc) * 100);
    near(shown(g, "I2 A"), 0.8 * 500);
    near(shown(g, "P2 W"), 0.8 * 0.9 * 5e5, 0);
  });
  test("the efficiency of the exam: 97 % with cos φ = 1 comes back as 97 %", () => {
    const g = run(placa(500, 3300, 500), desdeEtaMax(97, 0.75, 1, 10), rendMax(1));
    near(shown(g, "C OPT"), 0.75, 4);
    near(shown(g, "ETAMAX %"), 97);
  });
});

describe("INVERSOS", () => {
  test("from ηmax: P0 and Pcc", () => {
    const m = fromMaxEfficiency(0.97, 0.75, 1);
    const g = run(placa(500, 3300, 500), desdeEtaMax(97, 0.75, 1, 10));
    near(shown(g, "P0 PU"), m.P0, 4);
    near(shown(g, "PCC PU"), m.Pcc, 4);
    near(shown(g, "P0 W"), m.P0 * 5e5);
    near(shown(g, "UXCC PU"), Math.sqrt(0.1 ** 2 - m.Pcc ** 2), 4);
  });
  test("from two efficiencies", () => {
    const m = fromTwoEfficiencies({ c: 0.5, cosPhi: 0.8, eta: 0.965 }, { c: 1, cosPhi: 0.8, eta: 0.97 });
    const g = run(placa(500, 3300, 500), dosRend([96.5, 0.5, 0.8], [97, 1, 0.8]));
    near(shown(g, "P0 PU"), m.P0, 4);
    near(shown(g, "PCC PU"), m.Pcc, 4);
  });
  test("c for a given regulation: the inverse of the CARGA screen", () => {
    const re = 0.02, xe = Math.sqrt(0.08 ** 2 - 0.02 ** 2);
    const c = 0.7;
    const delta = regulation(re, xe, c, deg(0.8));
    expect(cForRegulation(re, xe, delta, deg(0.8))).toBeCloseTo(c, 9);
    const g = run(placa(500, 3300, 500), cc(3, [8, 2]), cParaReg(delta * 100, 0.8));
    near(shown(g, "C"), c, 3);
    near(shown(g, "I2 A"), c * 1000, 0);
    near(shown(g, "S2 VA"), c * 5e5, 0);
    near(shown(g, "P2 W"), c * 0.8 * 5e5, 0);
  });
  test("a regulation the transformer cannot give (more than ucc at c = 1 …) is told, not computed", () => {
    // a capacitive load that makes Δ more negative than the transformer can: no solution
    const g = run(placa(500, 3300, 500), cc(3, [8, 2]), cParaReg(-50, 0.8, 2));
    expect(shown(g, "C")).toBeUndefined();
    expect(g.screens.some((sc) => sc.some((x) => x[2] === "SIN SOLUCION"))).toBe(true);
  });
});

describe("what is missing is asked for", () => {
  const said = (g: ReturnType<typeof go>, text: string) => g.screens.some((sc) => sc.some((x) => x[2] === text));
  test("without the nameplate any other item says so and goes to PLACA", () => {
    const g = run(press(73 /* 4 CARGA */), typed(500, 3300, 500));
    expect(said(g, "PRIMERO LA PLACA")).toBe(true);
    near(shown(g, "I1N A"), 500e3 / 3300);
  });
  test("the load without the no-load test goes to ENSAYO VACIO, and then asks for the short-circuit", () => {
    const g = run(placa(500, 3300, 500), press(73 /* 4 CARGA */, 52 /* 3: in % */), typed(1.6, 4));
    expect(said(g, "FALTA ENSAYO VACIO")).toBe(true);
    near(shown(g, "GP PU"), 0.016, 4);
    const h = run(placa(500, 3300, 500), vacio(3, [1.6, 4]), press(73 /* 4 CARGA */, 52 /* 3: in % */), typed(8, 1.5));
    expect(said(h, "FALTA ENSAYO CC")).toBe(true);
    near(shown(h, "UCC %"), 8);
  });
  test("C PARA REGULACION without the short-circuit test", () => {
    const g = run(placa(500, 3300, 500), press(53 /* 6 INVERSOS */, 52 /* 3 C PARA REGULACION */));
    expect(said(g, "FALTA ENSAYO CC")).toBe(true);
  });
});

describe("the data persist", () => {
  test("NUEVOS clears them, EXIT / SEGUIR GUARDADOS keep them", () => {
    const mem = newMem();
    go(TRAFO1_LINES, flow(nuevo(), placa(500, 3300, 500), exit()), mem);
    expect(mem.L[1][1]).toBe(500000);
    go(TRAFO1_LINES, flow(press(71 /* EXIT at the start */), exit()), mem);
    expect(mem.L[1][1]).toBe(500000);
    go(TRAFO1_LINES, flow(seguir(), exit()), mem);
    expect(mem.L[1][1]).toBe(500000);
    go(TRAFO1_LINES, flow(nuevo(), exit()), mem);
    expect(mem.L[1][1]).toBe(0);
  });
  test("typed() is available to the tests of the menus", () => {
    expect(typed(1).inputs).toEqual([1]);
    expect(KEY.EXE).toBe(31);
  });
});
