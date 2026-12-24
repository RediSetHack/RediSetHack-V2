import { expect, it } from "vitest";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("./neo.css", import.meta.url), "utf8");

it("finishes every staggered card reveal by the time the card fully enters view", () => {
  const ranges = Array.from(
    css.matchAll(/\.neo-stagger\s*>[^{]+\{[^}]*animation-range:\s*([^;]+)/g),
    (match) => match[1],
  );
  expect(ranges).toEqual([
    "entry 0% entry 70%",
    "entry 10% entry 80%",
    "entry 20% entry 90%",
    "entry 30% entry 100%",
  ]);
});
