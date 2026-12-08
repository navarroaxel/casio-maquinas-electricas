import { newMem, type Gfx } from "./casioBasic";
import { MCC_LINES } from "../mcc";
import { compoundGenerator, otherPoint, radSToRpm, reducedVoltage, rpmToRadS, seriesMotor, shuntMotor, starting, type ShuntMachine } from "../dcmachine";
import { stackNeed, statements } from "./stackDepth";
import { arranque, datos, exit, flow, gen, go, motor, nuevo, press, punto, said, seguir, serie, shown, tension, typed, type Flow } from "./flowsMcc";

const run = (...parts: Flow[]) => go(MCC_LINES, flow(nuevo(), ...parts, exit()));
// the display rounds to 2 decimals (4 for the small values)
const near = (got: number | undefined, want: number, dec = 2) => expect(got).toBeCloseTo(want, dec);

// Data of past exams (the same as the site's tests of the DC machines).
// 70 HP motor, 230 V, ra = 0,2, rf = 115, Ia = 200 A, 1200 rpm, Prot = 500 W.
const M1: ShuntMachine = { U: 230, ra: 0.2, rf: 115, dUb: 0, Prot: 500, Padd: 0 };
// 10 HP motor, 230 V, ra = 0,25, rf = 230, 1 V per brush, Prot = 380 W, Padd = 1 % of 10 HP, I = 30 A, 1500 rpm.
const Padd2 = 0.01 * 10 * 745.7;
const M2: ShuntMachine = { U: 230, ra: 0.25, rf: 230, dUb: 2, Prot: 380, Padd: Padd2 };

describe("MOTOR DERIV", () => {
  test("exam 1: Ia = 200 A at 1200 rpm", () => {
    const g = run(datos(230, 0.2, 115, 0, 500), motor(2, 200, 1200));
    near(shown(g, "IF A"), 2);
    near(shown(g, "IA A"), 200);
    near(shown(g, "I A"), 202);
    near(shown(g, "E V"), 190);
    near(shown(g, "PEM W"), 38000);
    near(shown(g, "PEJE W"), 37500);
    near(shown(g, "PIN W"), 46460);
    near(shown(g, "TE NM"), 302.39);
    near(shown(g, "T UTIL NM"), 298.42);
    near(shown(g, "ETA %"), 80.71);
    near(shown(g, "KFI VS"), 190 / rpmToRadS(1200), 4);
  });
  test("the same data with the line current 200 A: Ia = 198 A", () => {
    const g = run(datos(230, 0.2, 115, 0, 500), motor(1, 200, 1200));
    const m = shuntMotor(M1, "line", 200, 1200);
    near(shown(g, "IA A"), 198);
    near(shown(g, "E V"), 190.4);
    near(shown(g, "TE NM"), 300.0, 1);
    near(shown(g, "T UTIL NM"), 296.0, 1);
    near(shown(g, "ETA %"), m.eta * 100);
  });
  test("exam 2: brushes, rotational and additional losses, I = 30 A at 1500 rpm", () => {
    const g = run(datos(230, 0.25, 230, 2, 380, Padd2), motor(1, 30, 1500));
    const m = shuntMotor(M2, "line", 30, 1500);
    near(shown(g, "IA A"), 29);
    near(shown(g, "E V"), 220.75);
    near(shown(g, "PEM W"), 6401.75);
    near(shown(g, "PCU A W"), 210.25);
    near(shown(g, "PESC W"), 58);
    near(shown(g, "PEXC W"), 230);
    near(shown(g, "PEJE W"), 5947.18, 1);
    near(shown(g, "ETA %"), 86.19, 1);
    near(shown(g, "PEJE W"), m.Pshaft, 1);
    // the balance closes: Pin = Pshaft + all the losses
    near(m.Pin, m.Pshaft + m.Pfield + m.PcuA + m.Pbrush + 380 + Padd2, 6);
  });
});

describe("NUEVO PUNTO", () => {
  const base = shuntMotor(M1, "armature", 200, 1200);
  test("the same Ia (0) reproduces the stored point", () => {
    const g = run(datos(230, 0.2, 115, 0, 500), motor(2, 200, 1200), punto(0));
    near(shown(g, "E V"), 190);
    near(shown(g, "N RPM"), 1200);
  });
  test("half the load with an extra 0,5 ohm in the armature", () => {
    const g = run(datos(230, 0.2, 115, 0, 500), motor(2, 200, 1200), punto(100, 0.5));
    const p = otherPoint(M1, { Ia: 200, E: base.E, rpm: 1200 }, 100, 0.5);
    near(p.E, 230 - 100 * 0.7, 10);
    near(shown(g, "E V"), p.E);
    near(shown(g, "N RPM"), p.rpm);
    near(shown(g, "TE NM"), p.Te);
    near(shown(g, "PEM W"), p.Pem);
    near(shown(g, "PEJE W"), p.Pshaft);
    near(shown(g, "I A"), p.I);
    near(shown(g, "ETA %"), p.eta * 100);
  });
});

describe("TENSION REDUC", () => {
  test("constant torque: Ia is kept and the speed falls with E (exam: half the voltage)", () => {
    const g = run(datos(230, 0.2, 115, 0, 500), motor(2, 200, 1200), tension(1, 115));
    near(shown(g, "IA NUEVA"), 200);
    near(shown(g, "E V"), 75);
    near(shown(g, "N RPM"), (1200 * 75) / 190);
    near(shown(g, "TE NM"), 190 / rpmToRadS(1200) * 200);
  });
  test("constant power with a small ra: Ia = 107,96 A", () => {
    const M: ShuntMachine = { U: 230, ra: 0.1, rf: 115, dUb: 0, Prot: 0, Padd: 0 };
    const r = reducedVoltage(M, { Ia: 50, E: 225, rpm: 1500 }, 115, "power")!;
    const g = run(datos(230, 0.1, 115), motor(2, 50, 1500), tension(2, 115));
    near(r.Ia, 107.96);
    near(shown(g, "IA NUEVA"), r.Ia);
    near(shown(g, "E V"), r.E);
    near(shown(g, "N RPM"), r.rpm);
    near(shown(g, "PEM W"), 11250, 1);
  });
  test("without ra the current doubles and the speed halves", () => {
    const g = run(datos(230, 0, 115), motor(2, 50, 1500), tension(2, 115));
    near(shown(g, "IA NUEVA"), 100);
    near(shown(g, "N RPM"), 750);
  });
  test("the 70 HP motor cannot give the same power at half the voltage: told, not computed", () => {
    const g = run(datos(230, 0.2, 115, 0, 500), motor(2, 200, 1200), tension(2, 115));
    expect(said(g, "SIN SOLUCION")).toBe(true);
    expect(shown(g, "IA NUEVA")).toBeUndefined();
    expect(reducedVoltage(M1, { Ia: 200, E: 190, rpm: 1200 }, 115, "power")).toBeUndefined();
  });
});

describe("ARRANQUE", () => {
  test("limit of twice the rated Ia: Rarr, direct current, torque", () => {
    const g = run(datos(230, 0.2, 115, 0, 500), motor(2, 200, 1200), arranque(400));
    const s = starting(M1, 400);
    near(s.Rarr, 0.375, 10);
    near(shown(g, "IA DIR A"), 1150);
    near(shown(g, "R ARR OHM"), 0.375, 4);
    near(shown(g, "P R ARR W"), 0.375 * 400 * 400);
    near(shown(g, "T ARR NM"), (190 / rpmToRadS(1200)) * 400);
    near(shown(g, "T DIR NM"), (190 / rpmToRadS(1200)) * 1150);
    near(shown(g, "IAD/IAN"), 5.75);
  });
  test("brush drop counts, and a limit above the direct current (1000 A) needs no resistor", () => {
    const g = run(datos(230, 0.25, 230, 2, 380), arranque(1000));
    near(shown(g, "IA DIR A"), 228 / 0.25);
    near(shown(g, "R ARR OHM"), 0, 4);
    expect(shown(g, "T ARR NM")).toBeUndefined(); // no operating point yet: no torque rows
  });
  test("without a stored operating point only the resistor rows appear", () => {
    const g = run(datos(230, 0.2, 115), arranque(230));
    near(shown(g, "R ARR OHM"), 0.8, 4);
    expect(shown(g, "T ARR NM")).toBeUndefined();
  });
});

describe("MOTOR SERIE", () => {
  // illustrative machine of the site's tests: 230 V, 0,5 ohm, 50 A at 1500 rpm
  const m = seriesMotor(230, 0.5, 50, 1500);
  test("k from the rated point and the rated point comes back", () => {
    const g = run(serie(1, 230, 0.5, 50, 1500, 50));
    near(shown(g, "K VS/A"), (230 - 25) / (50 * rpmToRadS(1500)), 4);
    near(shown(g, "N RPM"), 1500);
    near(shown(g, "TE NM"), m.k * 2500);
  });
  test("half the current: the motor speeds up", () => {
    const g = run(serie(1, 230, 0.5, 50, 1500, 25));
    const p = m.atIa(25);
    near(shown(g, "N RPM"), p.rpm);
    expect(p.rpm).toBeGreaterThan(2500);
    near(shown(g, "E V"), 230 - 12.5);
    near(shown(g, "TE NM"), p.T);
    near(shown(g, "PEM W"), p.Pem, 1);
    near(shown(g, "W RAD/S"), p.omega);
  });
  test("from a torque", () => {
    const T = 0.25 * m.k * 2500;
    const g = run(serie(2, 230, 0.5, 50, 1500, T));
    const p = m.atTorque(T);
    near(shown(g, "IA A"), 25);
    near(shown(g, "N RPM"), p.rpm);
    near(radSToRpm(p.omega), p.rpm, 9);
  });
});

describe("GEN COMPUESTO", () => {
  const v = { U: 250, I: 200, ra: 0.06, rs: 0.04, rd: 125, dUb: 2 };
  test("resolved exercise (50 kW, 250 V): long and short connection", () => {
    const l = run(gen(1, v));
    near(shown(l, "E V"), 272.2);
    near(shown(l, "IF DERIV"), 2, 3);
    near(shown(l, "IA A"), 202);
    near(shown(l, "IF SERIE"), 202);
    near(shown(l, "P CARGA W"), 50000);
    const s = run(gen(2, v));
    near(shown(s, "E V"), 272.124, 2);
    near(shown(s, "IA A"), 202.064, 2);
    near(shown(s, "IF SERIE"), 200);
    const m = compoundGenerator("short", v);
    near(shown(s, "IF DERIV"), m.Ifd, 3);
    near(shown(s, "PEM W"), m.E * m.Ia);
  });
  test("shunt generator: no rs is asked", () => {
    const g = run(gen(3, v));
    const m = compoundGenerator("shunt", v);
    near(shown(g, "E V"), m.E);
    near(m.E, 250 + 202 * 0.06 + 2, 10);
  });
});

const KEYS = [71, 72, 62, 52, 73, 63, 53, 74, 64, 54]; // the number keys 0-9

describe("what is missing is asked for", () => {
  test("without the data the shunt-motor items go to DATOS MOTOR", () => {
    const g = run(press(KEYS[2]), typed(230, 0.2, 115, 0, 0, 0));
    expect(said(g, "PRIMERO LOS DATOS")).toBe(true);
    expect(said(g, "DATOS GUARDADOS")).toBe(true);
  });
  test("a new point without the operating point goes to MOTOR DERIV", () => {
    const g = run(datos(230, 0.2, 115, 0, 500), press(KEYS[3], KEYS[1]), typed(200, 1200));
    expect(said(g, "FALTA MOTOR DERIV")).toBe(true);
    near(shown(g, "E V"), 190.4); // I = 200 A is the line current: Ia = 198 A
  });
  test("new data forget the stored operating point", () => {
    const g = run(datos(230, 0.2, 115, 0, 500), motor(2, 200, 1200), datos(230, 0.2, 115), press(KEYS[4], KEYS[1]), typed(200, 1200));
    expect(said(g, "FALTA MOTOR DERIV")).toBe(true);
  });
  test("the series motor and the generator need no stored data", () => {
    const g = go(MCC_LINES, flow(nuevo(), serie(1, 230, 0.5, 50, 1500, 50), gen(3, { U: 250, I: 100, ra: 0.1, rd: 100 }), exit()));
    near(shown(g, "N RPM"), 1500);
    near(shown(g, "E V"), 250 + 102.5 * 0.1);
  });
});

describe("the data persist", () => {
  test("NUEVOS clears them, EXIT / SEGUIR GUARDADOS keep them", () => {
    const mem = newMem();
    go(MCC_LINES, flow(nuevo(), datos(230, 0.2, 115, 0, 500), motor(2, 200, 1200), exit()), mem);
    expect(mem.L[1].slice(1, 10)).toEqual([230, 0.2, 115, 0, 500, 0, 1200, 200, 190]);
    go(MCC_LINES, flow(press(71 /* EXIT at the start */), exit()), mem);
    expect(mem.L[1][1]).toBe(230);
    const g = go(MCC_LINES, flow(seguir(), arranque(400), exit()), mem);
    near(shown(g, "R ARR OHM"), 0.375, 4);
    go(MCC_LINES, flow(nuevo(), exit()), mem);
    expect(mem.L[1][1]).toBe(0);
  });
});

// Screens the user reads: the "EXE" in the corner of the last line (columns 19-21) must not sit on top of anything, and no text
// may run off the 21 columns.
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

describe("MCC: the result screens say EXE and nothing is under it", () => {
  test("every item, in a typical flow", () => {
    const D = datos(230, 0.2, 115, 0, 500);
    const flows: Flow[] = [
      flow(nuevo(), D, exit()),
      flow(nuevo(), D, motor(1, 202, 1200), punto(100, 0.5), tension(1, 115), tension(2, 200), arranque(400), exit()),
      flow(nuevo(), datos(230, 0.25, 230, 2, 380, 75), motor(2, 29, 1500), tension(2, 150), arranque(100), exit()),
      flow(nuevo(), serie(1, 230, 0.5, 50, 1500, 25), serie(2, 230, 0.5, 50, 1500, 80), exit()),
      flow(nuevo(), gen(1, { U: 250, I: 200, ra: 0.06, rs: 0.04, rd: 125, dUb: 2 }), gen(2, { U: 250, I: 200, ra: 0.06, rs: 0.04, rd: 125 }), gen(3, { U: 250, I: 200, ra: 0.06, rd: 125 }), exit()),
    ];
    let hints = 0;
    for (const f of flows) hints += check(go(MCC_LINES, f));
    expect(hints).toBeGreaterThan(15);
  });
  test("a label never reaches the column of its value", () => {
    MCC_LINES.forEach((l, i) => {
      const m = /^Locate 1,\d,"(.*)"$/.exec(l);
      if (m && MCC_LINES[i + 1].startsWith("Locate 10,")) expect(m[1].length).toBeLessThan(10);
    });
  });
  test("prompts fit the screen and no string has a plus or minus sign", () => {
    for (const l of MCC_LINES) {
      for (const m of l.matchAll(/"([^"]*)"\?/g)) expect(m[1].length).toBeLessThanOrEqual(19);
      for (const m of l.matchAll(/"([^"]*)"/g)) expect(m[1]).not.toMatch(/[+\-–]/);
    }
  });
});

describe("MCC: limits of the calculator", () => {
  test("only the Lists 1 to 26 exist", () => {
    const used = new Set<number>();
    for (const l of MCC_LINES) for (const m of l.matchAll(/List (\d+)/g)) used.add(+m[1]);
    expect([...used].filter((n) => n < 1 || n > 26)).toEqual([]);
  });
  test("no expression needs more than 8 values or 20 commands on the stacks", () => {
    const bad = statements([...MCC_LINES])
      .map((st) => ({ st: st.trim(), ...stackNeed(st) }))
      .filter((x) => x.values > 8 || x.commands > 20);
    expect(bad.map((x) => `${x.values}v ${x.commands}c: ${x.st.slice(0, 90)}`)).toEqual([]);
  });
});
