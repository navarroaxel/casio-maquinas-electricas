import { stackNeed } from "./stackDepth";

describe("the estimate of the stacks", () => {
  test("a nested Horner series is far over the limit, and the same series one statement at a time is tiny", () => {
    let nested = "1–F÷462";
    for (const d of [380, 306, 240, 182, 132, 90, 56, 30, 12, 2]) nested = `1–F÷${d}×(${nested})`;
    expect(stackNeed(nested).values).toBeGreaterThan(10);
    expect(stackNeed("1–F÷380×C").values).toBeLessThanOrEqual(3);
  });
  test("simple things", () => {
    expect(stackNeed("1+2×3")).toEqual({ values: 3, commands: 2 });
    expect(stackNeed("(1+2)×3").values).toBe(2);
  });
});
