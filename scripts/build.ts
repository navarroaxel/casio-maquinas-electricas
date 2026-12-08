// Writes every program as a .g1m (g1m/) and as plain text (listings/), straight from the listings in src/lib/.
import { mkdirSync, writeFileSync } from "node:fs";
import { buildG1m } from "../src/lib/casioG1m";
import { MCC_LINES, MCC_NAME } from "../src/lib/mcc";
import { TRAFO1_LINES, TRAFO1_NAME } from "../src/lib/trafo1";
import { TRIPAR_LINES, TRIPAR_NAME } from "../src/lib/tripar";

const PROGRAMS: [string, string[]][] = [[TRAFO1_NAME, TRAFO1_LINES], [TRIPAR_NAME, TRIPAR_LINES], [MCC_NAME, MCC_LINES]];

mkdirSync("g1m", { recursive: true });
mkdirSync("listings", { recursive: true });
for (const [name, lines] of PROGRAMS) {
  const g1m = buildG1m(name, lines);
  writeFileSync(`g1m/${name}.g1m`, g1m);
  writeFileSync(`listings/${name}.txt`, lines.join("\n") + "\n");
  console.log(`${name.padEnd(9)} ${String(lines.length).padStart(4)} lines  ${String(g1m.length).padStart(6)} bytes`);
}
