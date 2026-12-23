import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function walk(dir, exts, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, exts, files);
    else if (exts.some((ext) => entry.name.endsWith(ext))) files.push(full);
  }
  return files;
}

function stripHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function stringsFromSource(source) {
  const found = [];
  const pattern = /(["'`])((?:\\.|(?!\1)[\s\S])*?)\1/g;
  let match;
  while ((match = pattern.exec(source))) {
    const value = match[2].replace(/\\n/g, " ").replace(/\\"/g, '"').replace(/\s+/g, " ").trim();
    if (value.length < 24) continue;
    if (/^https?:\/\//.test(value) && value.length < 80) {
      found.push(value);
      continue;
    }
    if (/[{};=]|function |className|import /.test(value)) continue;
    found.push(value);
  }
  return found;
}

function publicText(file, raw) {
  if (file.endsWith(".html")) return stripHtml(raw);
  if (file.endsWith(".xml")) return stripHtml(raw);
  return raw.trim();
}

const sections = [];

for (const file of [
  path.join(root, "client/index.html"),
  ...walk(path.join(root, "client/public"), [".html", ".txt", ".xml", ".json"]),
]) {
  const rel = path.relative(root, file);
  const text = publicText(file, fs.readFileSync(file, "utf8"));
  if (text) sections.push(`## ${rel}\n${text}`);
}

const sourceFiles = walk(path.join(root, "client/src"), [".ts", ".tsx"]).filter(
  (file) => !file.endsWith("vite-env.d.ts"),
);

for (const file of sourceFiles) {
  const rel = path.relative(root, file);
  const strings = stringsFromSource(fs.readFileSync(file, "utf8"));
  if (strings.length) sections.push(`## ${rel}\n${strings.join("\n")}`);
}

const corpus = sections.join("\n\n");
const output = `export const SITE_CORPUS = ${JSON.stringify(corpus)};\n`;

for (const dest of [
  path.join(root, "api/_lib/siteCorpus.ts"),
  path.join(root, "server/src/lib/siteCorpus.ts"),
]) {
  fs.writeFileSync(dest, output);
}

console.log(`corpus characters: ${corpus.length}`);
console.log(`sections: ${sections.length}`);
