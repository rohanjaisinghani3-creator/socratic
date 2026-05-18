import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const inputPath = process.env.SOCRATIC_CASE_STORE ?? "data/generated/cases-top5000.jsonl";
const outputDir = process.env.SOCRATIC_CASE_DIR ?? "data/generated/cases";
const manifestPath = process.env.SOCRATIC_CASE_MANIFEST ?? "data/generated/case-manifest.json";

fs.mkdirSync(outputDir, { recursive: true });

const manifest = {};
const input = fs.createReadStream(inputPath, { encoding: "utf-8" });
const lines = readline.createInterface({ input, crlfDelay: Infinity });
let count = 0;

for await (const line of lines) {
  if (!line.trim()) continue;
  const record = JSON.parse(line);
  const id = String(record.id);
  const filePath = path.join(outputDir, `${id}.json`);
  fs.writeFileSync(filePath, JSON.stringify(record));
  manifest[id] = {
    id,
    slug: record.slug,
    case_name: record.case_name,
    citation_count: record.citation_count,
    file: filePath
  };
  count += 1;
}

fs.writeFileSync(manifestPath, JSON.stringify({ count, cases: manifest }, null, 2));
console.log(JSON.stringify({ count, outputDir, manifestPath }, null, 2));
