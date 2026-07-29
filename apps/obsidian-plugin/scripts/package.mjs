import { cp, mkdir, rm } from "node:fs/promises";

const target = new URL("../release/ob-stock-review/", import.meta.url);
await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
for (const file of ["main.js", "manifest.json", "styles.css", "versions.json"]) {
  await cp(new URL(`../${file}`, import.meta.url), new URL(file, target));
}
console.log(`Packaged plugin at ${target.pathname}`);
