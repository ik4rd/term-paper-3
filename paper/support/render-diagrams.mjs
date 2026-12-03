import { spawnSync } from "node:child_process";
import {
  mkdir,
  readFile,
  readdir,
  rename,
  stat,
  writeFile,
} from "node:fs/promises";
import { D2 } from "@d2lang/d2";

function ignoreMissing(error) {
  if (error.code !== "ENOENT") throw error;
}

const stylePath = "support/styles/diagram.d2";
const sourceDir = "diagrams";
const outputDir = "support/build/d2";
const sources = (
  await readdir(sourceDir, { withFileTypes: true, recursive: true })
)
  .filter((entry) => entry.isFile() && entry.name.endsWith(".d2"))
  .map((entry) => `${entry.parentPath}/${entry.name}`);
const inputs = [stylePath, ...sources];
const dependencies = [
  ...inputs,
  "support/package-lock.json",
  "support/render-diagrams.mjs",
];
const timestamps = await Promise.all(dependencies.map((path) => stat(path)));
const newestInput = Math.max(...timestamps.map((file) => file.mtimeMs));
const jobs = [];

for (const input of sources) {
  const name = input.slice(sourceDir.length + 1);
  if (name.includes("/")) continue;
  const output = `${outputDir}/${name}.pdf`;
  const existing = await stat(output).catch(ignoreMissing);
  if (!existing || existing.mtimeMs < newestInput) jobs.push({ input, output });
}

await mkdir(outputDir, { recursive: true });
const manifestPath = `${outputDir}/dependencies.tex`;
const manifest = dependencies
  .filter((path) => /^[\w./ -]+$/.test(path))
  .sort()
  .map((path) => `\\IfFileExists{${path}}{}{}%\n`)
  .join("");
const previousManifest = await readFile(manifestPath, "utf8").catch(
  ignoreMissing,
);
if (manifest !== previousManifest) await writeFile(manifestPath, manifest);

if (jobs.length > 0) {
  const fs = Object.fromEntries(
    await Promise.all(
      inputs.map(async (path) => [path, await readFile(path, "utf8")]),
    ),
  );
  const d2 = new D2();
  try {
    for (const { input, output } of jobs) {
      console.log(`D2: ${input} -> ${output}`);
      const svg = await d2
        .renderSVG({
          fs: { ...fs, [input]: `${fs[input]}\n${fs[stylePath]}` },
          inputPath: input,
          options: { themeID: 1, pad: 6, scale: 1 },
        })
        .catch((error) => {
          throw new Error(`${input}: ${error.message}`);
        });
      const pdf = spawnSync(
        "rsvg-convert",
        ["--format=pdf", "--dpi-x=96", "--dpi-y=96"],
        {
          input: svg,
          maxBuffer: 16 * 1024 * 1024,
        },
      );
      if (pdf.error) throw pdf.error;
      if (pdf.status !== 0) throw new Error(pdf.stderr.toString());
      const temporary = `${output}.${process.pid}.tmp`;
      await writeFile(temporary, pdf.stdout);
      await rename(temporary, output);
    }
  } finally {
    await d2.dispose();
  }
}
