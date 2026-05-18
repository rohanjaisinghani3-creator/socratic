import fs from "node:fs";
import readline from "node:readline";
import Typesense from "typesense";

const collectionName = process.env.TYPESENSE_COLLECTION ?? "cases";
const searchPath = process.env.SOCRATIC_SEARCH_STORE ?? "data/generated/search-top5000.jsonl";

const client = new Typesense.Client({
  nodes: [
    {
      host: process.env.TYPESENSE_HOST ?? "localhost",
      port: Number(process.env.TYPESENSE_PORT ?? "8108"),
      protocol: process.env.TYPESENSE_PROTOCOL ?? "http"
    }
  ],
  apiKey: process.env.TYPESENSE_API_KEY ?? "socratic-dev-key",
  connectionTimeoutSeconds: 10
});

const schema = {
  name: collectionName,
  fields: [
    { name: "id", type: "string" },
    { name: "slug", type: "string" },
    { name: "case_name", type: "string" },
    { name: "case_name_short", type: "string", optional: true },
    { name: "citations", type: "string[]", optional: true },
    { name: "court", type: "string", optional: true, facet: true },
    { name: "court_jurisdiction", type: "string", optional: true, facet: true },
    { name: "date_filed", type: "string", optional: true },
    { name: "citation_count", type: "int32", sort: true },
    { name: "subjects", type: "string[]", optional: true, facet: true },
    { name: "is_core", type: "bool", facet: true },
    { name: "snippet", type: "string", optional: true },
    { name: "search_text", type: "string", optional: true }
  ],
  default_sorting_field: "citation_count"
};

async function ensureCollection() {
  try {
    await client.collections(collectionName).delete();
  } catch (error) {
    if (error.httpStatus !== 404) throw error;
  }
  await client.collections().create(schema);
}

async function readJsonl(path) {
  const rows = [];
  const input = fs.createReadStream(path, { encoding: "utf-8" });
  const lines = readline.createInterface({ input, crlfDelay: Infinity });
  for await (const line of lines) {
    if (line.trim()) rows.push(JSON.parse(line));
  }
  return rows;
}

await ensureCollection();
const documents = await readJsonl(searchPath);
const result = await client.collections(collectionName).documents().import(documents, { action: "upsert" });
const failures = result.split("\n").filter((line) => line && JSON.parse(line).success === false);

console.log(JSON.stringify({
  collection: collectionName,
  indexed: documents.length,
  failures: failures.length,
  searchPath
}, null, 2));

if (failures.length) {
  console.error(failures.slice(0, 5).join("\n"));
  process.exit(1);
}
