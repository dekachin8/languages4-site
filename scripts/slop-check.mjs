#!/usr/bin/env node
// slop-check: a report-only scan of the built site (dist/) for AI-made tells.
// It never fails the build: it always exits 0. Run after `npm run build`.
//
// Reports:
//   1. Shipped images with an AI DigitalSourceType, a C2PA pointer,
//      a stock credit, or an embedded caption (uses exiftool when installed,
//      otherwise a byte scan that finds less).
//   2. HTML comments left in dist/**/*.html.
//   3. Emoji inside headings (h1-h6).
//   4. Whether the brand fonts named in DESIGN_SYSTEM.md are applied in the
//      built CSS, and whether anything loads them.
//   5. Broken local image paths: every <img src>, srcset and CSS url() in
//      dist/ that does not resolve to a file in dist/ (case-sensitive, as on
//      Netlify's Linux servers).
//   6. Emoji anywhere in page text (scripts and styles skipped). Use the drawn
//      set in src/utils/l4Icons.ts (<Icon name="...">) instead.
//   7. The stock checkmark path (Heroicons "M5 13l4 4L19 7"); use <Icon name="check">.
//   8. Hidden characters in page text: zero-width spaces and joiners, word
//      joiners, soft hyphens, stray byte-order marks, direction controls and
//      Unicode tag characters. AI tools and copy-paste leave these behind, and
//      some tools use them as invisible watermarks. Delete them in the source.
//      Narrow and regular no-break spaces typed as characters are counted as a
//      note only (French punctuation uses them on purpose).
import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, relative, extname, dirname, posix } from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const DIST = join(ROOT, "dist");
const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".tif", ".tiff"]);
// Pictographs, flags and keycaps. The text symbols (c) (r) and TM count only
// when followed by the emoji variation selector (U+FE0F).
const EMOJI = /(?![\u00A9\u00AE\u2122](?!\uFE0F))(?:\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]|\u20E3)/u;

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

const rel = (p) => relative(DIST, p);
const line = (s = "") => console.log(s);

async function checkImages(files) {
  const images = files.filter((f) => IMAGE_EXT.has(extname(f).toLowerCase()));
  const findings = { ai: [], c2pa: [], stock: [], caption: [] };
  const hasExiftool = spawnSync("exiftool", ["-ver"], { encoding: "utf8" }).status === 0;

  if (hasExiftool && images.length) {
    const res = spawnSync(
      "exiftool",
      ["-j", "-q", "-DigitalSourceType", "-Provenance", "-JUMBF:all", "-Credit", "-CreditLine",
       "-Source", "-Description", "-Caption-Abstract", "-UserComment", "-ImageDescription", ...images],
      { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
    );
    const rows = res.stdout.trim() ? JSON.parse(res.stdout) : [];
    for (const r of rows) {
      const f = rel(r.SourceFile);
      const dst = String(r.DigitalSourceType || "");
      if (/algorithmic|trainedAlgorithmicMedia|compositeSynthetic/i.test(dst)) findings.ai.push(`${f}  (${dst.split("/").pop()})`);
      const jumbf = Object.keys(r).some((k) => /^JUMBF|C2PA/i.test(k));
      if (r.Provenance || jumbf) findings.c2pa.push(`${f}  (${r.Provenance || "JUMBF/C2PA block"})`);
      const credit = r.Credit || r.CreditLine;
      if (credit) findings.stock.push(`${f}  (${credit}${r.Source ? `, id ${r.Source}` : ""})`);
      const caption = r.Description || r["Caption-Abstract"] || r.UserComment || r.ImageDescription;
      if (caption) findings.caption.push(`${f}  ("${String(caption).slice(0, 60)}")`);
    }
  } else {
    for (const img of images) {
      const buf = (await readFile(img)).toString("latin1");
      const f = rel(img);
      if (/trainedAlgorithmicMedia|compositeSynthetic/i.test(buf)) findings.ai.push(f);
      if (/c2pa|jumb/i.test(buf)) findings.c2pa.push(f);
      if (/photoshop:Credit|stock\.adobe\.com|Getty Images|Shutterstock/i.test(buf)) findings.stock.push(f);
      if (/dc:description|UserComment/i.test(buf)) findings.caption.push(f);
    }
  }

  line(`1. Images (${images.length} shipped; ${hasExiftool ? "exiftool" : "byte scan, exiftool not found"})`);
  const show = (label, list) => {
    line(`   ${label}: ${list.length}`);
    for (const x of list) line(`     - ${x}`);
  };
  show("AI DigitalSourceType", findings.ai);
  show("C2PA / Content Credentials pointer", findings.c2pa);
  show("Stock credit", findings.stock);
  show("Embedded caption", findings.caption);
}

function checkComments(htmlByFile) {
  let total = 0;
  const perFile = [];
  for (const [f, html] of htmlByFile) {
    const n = (html.match(/<!--/g) || []).length;
    if (n) perFile.push([rel(f), n]);
    total += n;
  }
  const index = htmlByFile.get(join(DIST, "index.html"));
  line(`2. HTML comments: ${total} across ${perFile.length} of ${htmlByFile.size} pages` +
    (index !== undefined ? ` (dist/index.html: ${(index.match(/<!--/g) || []).length})` : ""));
  for (const [f, n] of perFile.sort((a, b) => b[1] - a[1]).slice(0, 10)) line(`     - ${f}: ${n}`);
}

function checkHeadingEmoji(htmlByFile) {
  const hits = [];
  for (const [f, html] of htmlByFile) {
    for (const m of html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)) {
      const text = m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      if (EMOJI.test(text)) hits.push(`${rel(f)}  <h${m[1]}> ${text.slice(0, 80)}`);
    }
  }
  const pages = new Set(hits.map((h) => h.split("  ")[0]));
  line(`3. Emoji in headings: ${hits.length} headings on ${pages.size} pages`);
  for (const h of hits.slice(0, 25)) line(`     - ${h}`);
  if (hits.length > 25) line(`     ... and ${hits.length - 25} more`);
}

function checkTextEmoji(htmlByFile) {
  const counts = new Map();
  const pages = new Map();
  const ALL = new RegExp(EMOJI.source, "gu");
  for (const [f, html] of htmlByFile) {
    const text = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "").replace(/<[^>]+>/g, " ");
    const found = text.match(ALL) || [];
    if (found.length) pages.set(rel(f), found.length);
    for (const e of found) counts.set(e, (counts.get(e) || 0) + 1);
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  line(`6. Emoji in page text: ${total} on ${pages.size} pages` +
    (counts.size ? ` (${[...counts].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([e, n]) => `${e} ${n}`).join(", ")})` : ""));
  for (const [f, n] of [...pages].sort((a, b) => b[1] - a[1]).slice(0, 10)) line(`     - ${f}: ${n}`);
}

function checkStockIcons(htmlByFile) {
  const hits = [];
  for (const [f, html] of htmlByFile) {
    const n = (html.match(/d="M5 13l4 4L19 7"/g) || []).length;
    if (n) hits.push(`${rel(f)}: ${n}`);
  }
  line(`7. Stock checkmark path: on ${hits.length} pages`);
  for (const h of hits.slice(0, 10)) line(`     - ${h}`);
}

async function checkFonts(files, htmlByFile) {
  line("4. Brand fonts");
  const dsPath = join(ROOT, "DESIGN_SYSTEM.md");
  if (!existsSync(dsPath)) {
    line("   DESIGN_SYSTEM.md not found; skipped");
    return;
  }
  const ds = await readFile(dsPath, "utf8");
  const declared = [...ds.matchAll(/\*\*(\w+) Font: "([^"]+)"\*\*/g)].map((m) => ({ role: m[1], name: m[2] }));
  const css = (await Promise.all(files.filter((f) => f.endsWith(".css")).map((f) => readFile(f, "utf8")))).join("\n");
  const anyHtml = [...htmlByFile.values()].join("\n");
  const families = [...css.matchAll(/font-family:\s*([^;}]+)/g)].map((m) => m[1].toLowerCase());
  const bodyRule = css.match(/(?:^|[},])\s*(?:html|body)[^{]*\{[^}]*font-family:\s*([^;}]+)/i);
  const firstFamilyOf = (list) => (list || "").split(",")[0].replace(/["']/g, "").trim().toLowerCase();

  for (const { role, name } of declared) {
    const keys = [name.toLowerCase(), name.toLowerCase().replace(/\s+/g, "-")];
    const used = families.filter((fam) => keys.some((k) => fam.includes(k)));
    const firstChoice = used.filter((fam) => keys.includes(firstFamilyOf(fam)));
    const fontFace = keys.some((k) => new RegExp(`@font-face\\s*\\{[^}]*font-family:\\s*["']?${k}`, "i").test(css));
    const typekit = /use\.typekit\.net/.test(anyHtml);
    const onBody = bodyRule && keys.includes(firstFamilyOf(bodyRule[1]));
    const loaded = fontFace ? "@font-face in built CSS" : typekit ? "not in built CSS; an Adobe Fonts (Typekit) kit is linked, which may supply it" : "nothing loads it (works only where it is installed locally)";
    line(`   ${role}: "${name}"`);
    line(`     - font-family rules naming it: ${used.length} (${firstChoice.length} as first choice)`);
    line(`     - set on html/body: ${onBody ? "yes" : "no"}${bodyRule ? ` (body stack starts with ${firstFamilyOf(bodyRule[1])})` : ""}`);
    line(`     - loaded by: ${loaded}`);
  }
}

const URL_IN_CSS = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]*))\s*\)/gi;

async function checkBrokenImages(files, htmlByFile) {
  const present = new Set(files.map((f) => "/" + relative(DIST, f).split("\\").join("/")));
  const broken = new Map(); // ref -> Set of pages that use it
  const check = (raw, fromFile, imagesOnly = false) => {
    const ref = (raw || "").trim().replace(/&amp;/g, "&");
    if (!ref || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref)) return; // external, data:, protocol-relative
    let path = ref.split(/[?#]/)[0];
    if (imagesOnly && !IMAGE_EXT.has(extname(path).toLowerCase())) return;
    try { path = decodeURI(path); } catch { /* keep raw */ }
    const base = "/" + relative(DIST, dirname(fromFile)).split("\\").join("/");
    const abs = path.startsWith("/") ? posix.normalize(path) : posix.normalize(posix.join(base, path));
    if (present.has(abs) || present.has(posix.join(abs, "index.html"))) return;
    if (!broken.has(ref)) broken.set(ref, new Set());
    broken.get(ref).add(rel(fromFile));
  };
  const attr = (tag, name) => {
    const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"));
    return m ? (m[1] ?? m[2]) : null;
  };
  for (const [f, html] of htmlByFile) {
    for (const [tag] of html.matchAll(/<(?:img|source)\b[^>]*>/gi)) {
      const src = attr(tag, "src");
      if (src !== null) check(src, f);
      const srcset = attr(tag, "srcset");
      if (srcset) for (const part of srcset.split(/,\s+/)) check(part.trim().split(/\s+/)[0], f);
    }
    for (const m of html.matchAll(URL_IN_CSS)) check(m[1] ?? m[2] ?? m[3], f, true);
  }
  for (const f of files.filter((x) => x.endsWith(".css"))) {
    const css = await readFile(f, "utf8");
    for (const m of css.matchAll(URL_IN_CSS)) check(m[1] ?? m[2] ?? m[3], f, true);
  }
  const total = [...broken.values()].reduce((n, s) => n + s.size, 0);
  line(`5. Broken local image paths: ${broken.size} (${total} page references)`);
  for (const [ref, pages] of [...broken].sort()) {
    const list = [...pages].sort();
    line(`     - ${ref}  <- ${list.slice(0, 3).join(", ")}${list.length > 3 ? ` (+${list.length - 3} more)` : ""}`);
  }
}

// Hidden characters. A zero-width joiner inside an emoji sequence is normal,
// so ZWJ counts only when it is not between two pictographs.
const HIDDEN = [
  ["zero-width space", /\u200B/gu],
  ["zero-width non-joiner", /\u200C/gu],
  ["zero-width joiner (outside emoji)", /(?<!\p{Extended_Pictographic}\uFE0F?)\u200D|\u200D(?!\p{Extended_Pictographic})/gu],
  ["word joiner / invisible operators", /[\u2060-\u2064]/gu],
  ["byte-order mark", /\uFEFF/gu],
  ["soft hyphen", /\u00AD/gu],
  ["Mongolian vowel separator", /\u180E/gu],
  ["direction control", /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu],
  ["Unicode tag character", /[\u{E0000}-\u{E007F}]/gu],
];
const ODD_SPACES = /[\u00A0\u202F]/gu;
const show = (t, i) => JSON.stringify(t.slice(Math.max(0, i - 30), i + 30).replace(/\s+/g, " "))
  .replace(/[\u00A0\u00AD\u180E\u200B-\u200F\u202A-\u202F\u2060-\u2064\u2066-\u2069\uFEFF]|[\u{E0000}-\u{E007F}]/gu, "\u2588");

function checkHiddenChars(htmlByFile) {
  const kinds = new Map();
  const hits = [];
  let odd = 0;
  const oddPages = new Set();
  for (const [f, html] of htmlByFile) {
    const text = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "").replace(/<[^>]+>/g, " ");
    for (const [name, re] of HIDDEN) {
      for (const m of text.matchAll(re)) {
        kinds.set(name, (kinds.get(name) || 0) + 1);
        if (hits.length < 15) hits.push(`${rel(f)}  ${name}: ${show(text, m.index)}`);
      }
    }
    const n = (text.match(ODD_SPACES) || []).length;
    if (n) { odd += n; oddPages.add(rel(f)); }
  }
  const total = [...kinds.values()].reduce((a, b) => a + b, 0);
  line(`8. Hidden characters in page text: ${total}` +
    (kinds.size ? ` (${[...kinds].map(([k, n]) => `${k} ${n}`).join(", ")})` : ""));
  for (const h of hits) line(`     - ${h}`);
  line(`   Note: ${odd} no-break spaces typed as characters on ${oddPages.size} pages (usually harmless).`);
}

async function main() {
  line("slop-check (report only; never blocks the build)");
  line("");
  if (!existsSync(DIST)) {
    line("dist/ not found. Run `npm run build` first.");
    return;
  }
  const files = await walk(DIST);
  const htmlFiles = files.filter((f) => f.endsWith(".html"));
  const htmlByFile = new Map(await Promise.all(htmlFiles.map(async (f) => [f, await readFile(f, "utf8")])));
  await checkImages(files);
  line("");
  checkComments(htmlByFile);
  line("");
  checkHeadingEmoji(htmlByFile);
  line("");
  await checkFonts(files, htmlByFile);
  line("");
  await checkBrokenImages(files, htmlByFile);
  line("");
  checkTextEmoji(htmlByFile);
  line("");
  checkStockIcons(htmlByFile);
  line("");
  checkHiddenChars(htmlByFile);
}

main().catch((err) => {
  console.log(`slop-check could not finish: ${err.message}`);
}).finally(() => process.exit(0));
