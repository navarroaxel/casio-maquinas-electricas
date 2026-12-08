import { type Gfx } from "./casioBasic";
import { TRAFO1_LINES } from "../trafo1";
import { cParaReg, carga, cc, desdeEtaMax, dosRend, exit, flow, go, nuevo, placa, rendMax, vacio, type Flow } from "./flows";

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

describe("TRAFO1: the result screens say EXE and nothing is under it", () => {
  test("every item, in a typical flow", () => {
    const P = placa(1500, 15000, 3000);
    const flows: Flow[] = [
      flow(nuevo(), P, exit()),
      flow(nuevo(), P, vacio(2, [3000, 20, 7000]), exit()),
      flow(nuevo(), P, vacio(3, [0.5, 3]), cc(2, [207, 460, 31740]), carga(0, 0.8), rendMax(0.9), exit()),
      flow(nuevo(), P, desdeEtaMax(97, 0.75, 1, 10), carga(1, 0.8, 2), cParaReg(3, 0.8), exit()),
      flow(nuevo(), P, dosRend([96.5, 0.5, 0.8], [97, 1, 0.8], 8), exit()),
    ];
    let hints = 0;
    for (const f of flows) hints += check(go(TRAFO1_LINES, f));
    expect(hints).toBeGreaterThan(8);
  });
  test("a label never reaches the column of its value", () => {
    TRAFO1_LINES.forEach((l, i) => {
      const m = /^Locate 1,\d,"(.*)"$/.exec(l);
      if (m && TRAFO1_LINES[i + 1].startsWith("Locate 10,")) expect(m[1].length).toBeLessThan(10);
    });
  });
});
