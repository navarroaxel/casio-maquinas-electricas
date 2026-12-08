import { MCC_LINES } from "../mcc";
import { TRAFO1_LINES } from "../trafo1";
import { TRIPAR_LINES } from "../tripar";
import { stackNeed, statements } from "./stackDepth";

const PROGRAMS = [["TRAFO1", TRAFO1_LINES], ["TRIPAR", TRIPAR_LINES], ["MCC", MCC_LINES]] as const;

// Limits of the calculator that the test interpreter does not enforce by itself: a program that breaks one stops on the device.
describe.each(PROGRAMS)("%s", (_name, lines) => {
  test("only the Lists 1 to 26 exist (List 27 is an error on the calculator)", () => {
    const used = new Set<number>();
    for (const l of lines) for (const m of l.matchAll(/List (\d+)/g)) used.add(+m[1]);
    expect([...used].filter((n) => n < 1 || n > 26)).toEqual([]);
  });
  test("a list literal is a list of at most 999 elements", () => {
    for (const l of lines) for (const m of l.matchAll(/\{([^}]*)\}→List/g)) expect(m[1].split(",").length).toBeLessThanOrEqual(999);
  });
  // "Stack ERROR": an expression needing more than 10 levels of the numeric stack or 26 of the command stack (margin: the
  // estimate is not the calculator's own)
  test("no expression needs more than 8 values or 20 commands on the stacks", () => {
    const bad = statements([...lines])
      .map((st) => ({ st: st.trim(), ...stackNeed(st) }))
      .filter((x) => x.values > 8 || x.commands > 20);
    expect(bad.map((x) => `${x.values}v ${x.commands}c: ${x.st.slice(0, 90)}`)).toEqual([]);
  });
});
