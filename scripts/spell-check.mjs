#!/usr/bin/env node
// spell-check: a report-only spelling pass over the article sources
// (src/content/**/*.md). It never fails the build: it always exits 0.
//
// Reports:
//   1. Unknown words from cspell (config: cspell.json; project words:
//      cspell-words.txt). Front matter, HTML tags, link targets and URLs are
//      skipped, so only the body text is checked. American English.
//   2. "Language 4" / "Language4" (the name is "Languages 4").
//   3. Lowercase "indigenous" (capitalize it: Indigenous peoples, Indigenous
//      languages). Front matter title and description are checked too.
//
// Before adding a word to cspell-words.txt, check it is spelled right in its
// source. A real misspelling stays a finding until the article is fixed.
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const CONTENT = join(ROOT, "src", "content");
const line = (s = "") => console.log(s);

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(p)));
    else if (entry.name.endsWith(".md")) out.push(p);
  }
  return out;
}

function runCspell() {
  const bin = join(ROOT, "node_modules", ".bin", "cspell");
  const res = spawnSync(bin, ["lint", "--no-progress", "--no-summary", "--no-exit-code", "--no-color", "src/content/**/*.md"], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (res.error) return { error: res.error.message, hits: [] };
  const hits = [];
  for (const l of (res.stdout || "").split("\n")) {
    const m = l.match(/^(.*?):(\d+):(\d+) - Unknown word \((.+?)\)(?: fix: \((.+?)\))?/);
    if (m) hits.push({ file: m[1], line: +m[2], word: m[4], fix: m[5] });
  }
  return { hits, stderr: res.stderr };
}

// Body text plus the title and description values; no paths, tags or URLs.
function proseOf(src) {
  let body = src;
  let head = "";
  const fm = src.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (fm) {
    head = fm[1]
      .split("\n")
      .filter((l) => /^\s*(title|description|seriesTitle):/.test(l))
      .join("\n");
    body = src.slice(fm[0].length);
  }
  const blank = (s) => s.replace(/[^\n]/g, " ");
  const clean = (s) =>
    s
      .replace(/\]\([^)]*\)/g, blank)
      .replace(/<[^>\n]+>/g, blank)
      .replace(/https?:\/\/\S+/g, blank)
      .replace(/\/[\w./-]+\.(?:webp|png|jpe?g|gif|svg|pdf)\b/gi, blank);
  return { head: clean(head), body: clean(body), offset: fm ? fm[0].split("\n").length - 1 : 0 };
}

function findAll(files, texts, re) {
  const hits = [];
  for (const f of files) {
    const { head, body, offset } = proseOf(texts.get(f));
    for (const [part, base] of [[head, 0], [body, offset]]) {
      const lines = part.split("\n");
      lines.forEach((l, i) => {
        for (const m of l.matchAll(re)) {
          const ctx = l.slice(Math.max(0, m.index - 35), m.index + m[0].length + 35).trim();
          hits.push(`${relative(ROOT, f)}:${base + i + 1}  "${ctx}"`);
        }
      });
    }
  }
  return hits;
}

async function main() {
  line("spell-check (report only; never blocks the build)");
  line("");
  const files = (await walk(CONTENT)).sort();
  const texts = new Map(await Promise.all(files.map(async (f) => [f, await readFile(f, "utf8")])));

  const { hits, error } = runCspell();
  if (error) {
    line(`1. Unknown words: cspell could not run (${error}). Run npm install.`);
  } else {
    const byWord = new Map();
    for (const h of hits) {
      if (!byWord.has(h.word)) byWord.set(h.word, []);
      byWord.get(h.word).push(h);
    }
    const pages = new Set(hits.map((h) => h.file));
    line(`1. Unknown words (cspell): ${hits.length} in ${pages.size} of ${files.length} files (${byWord.size} distinct)`);
    for (const [word, list] of [...byWord].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, 40)) {
      const fix = list[0].fix ? ` -> ${list[0].fix}` : "";
      const where = list.slice(0, 2).map((h) => `${relative(ROOT, join(ROOT, h.file))}:${h.line}`).join(", ");
      line(`     - ${word}${fix} (${list.length}): ${where}${list.length > 2 ? ` (+${list.length - 2} more)` : ""}`);
    }
    if (byWord.size > 40) line(`     ... and ${byWord.size - 40} more words`);
  }
  line("");

  const l4 = findAll(files, texts, /\bLanguage ?4(?!\d)/g);
  line(`2. "Language 4" (should be "Languages 4"): ${l4.length}`);
  for (const h of l4.slice(0, 25)) line(`     - ${h}`);
  if (l4.length > 25) line(`     ... and ${l4.length - 25} more`);
  line("");

  const ind = findAll(files, texts, /\bindigenous\b/g);
  line(`3. Lowercase "indigenous" (capitalize as a proper adjective): ${ind.length}`);
  for (const h of ind.slice(0, 25)) line(`     - ${h}`);
  if (ind.length > 25) line(`     ... and ${ind.length - 25} more`);
}

main()
  .catch((err) => console.log(`spell-check could not finish: ${err.message}`))
  .finally(() => process.exit(0));
