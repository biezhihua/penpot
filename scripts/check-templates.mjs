#!/usr/bin/env node

// Checks the builtin templates listed in `backend/resources/app/onboarding.edn`:
// ids are unique, every file exists and is a binfile-v3 package in the verbose
// layout, every template has a thumbnail, and the sample libraries of the
// workspace libraries dialog are part of the list.
//
// Usage: node scripts/check-templates.mjs

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TEMPLATES = "backend/resources/app/onboarding.edn";
const LIBRARIES = "frontend/src/app/main/ui/workspace/libraries.cljs";
const THUMBNAILS = "frontend/resources/images/thumbnails";

const read = (path) => readFileSync(join(ROOT, path), "utf8");

function parseTemplates(text) {
  const entry = /\{:id "([^"]+)"\s+:name "([^"]+)"\s+:file-uri "([^"]+)"\}/g;
  const templates = [...text.matchAll(entry)].map(([, id, name, uri]) => ({
    id,
    name,
    uri,
  }));
  const total = text.match(/\{:id\s/g)?.length ?? 0;
  if (templates.length === 0 || templates.length !== total) {
    throw new Error(`cannot parse ${TEMPLATES}`);
  }
  return templates;
}

// Returns the reason why the file cannot be used, or null when it is valid.
async function checkFile({ uri }) {
  const response = await fetch(uri, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) return `HTTP ${response.status} for ${uri}`;

  const data = Buffer.from(await response.arrayBuffer());
  if (data.toString("latin1", 0, 4) !== "PK\x03\x04") {
    return `not a binfile-v3 package: ${uri}`;
  }

  // The names in a zip are not compressed. The verbose layout stores every
  // shape in its own entry: files/<file-id>/pages/<page-id>/<shape-id>.json
  const names = data.toString("latin1");
  if (!names.includes("manifest.json")) return `no manifest in ${uri}`;
  if (!/files\/[0-9a-f-]{36}\/pages\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.json/.test(names)) {
    return `not in the verbose layout: ${uri}`;
  }
  return null;
}

const templates = parseTemplates(read(TEMPLATES));
const ids = new Set();
const errors = [];

for (const { id } of templates) {
  if (ids.has(id)) errors.push(`${id}: duplicated id`);
  ids.add(id);
  const thumbnail = `${THUMBNAILS}/template-${id}.jpg`;
  if (!existsSync(join(ROOT, thumbnail))) errors.push(`${id}: missing ${thumbnail}`);
}

const samples = [...read(LIBRARIES).matchAll(/\{:id "([^"]+)", :name "/g)];
if (samples.length === 0) errors.push(`no sample libraries found in ${LIBRARIES}`);
for (const id of new Set(samples.map((match) => match[1]))) {
  if (!ids.has(id)) errors.push(`${id}: used in ${LIBRARIES}, not in ${TEMPLATES}`);
}

const results = await Promise.all(
  templates.map((template) => checkFile(template).catch((cause) => `${cause.message}: ${template.uri}`)),
);
results.forEach((error, index) => {
  if (error) errors.push(`${templates[index].id}: ${error}`);
});

for (const error of errors) console.error(`ERROR ${error}`);
console.log(`${templates.length} templates checked, ${errors.length} errors`);
process.exitCode = errors.length > 0 ? 1 : 0;
