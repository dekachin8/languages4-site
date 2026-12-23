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
//   7. Stock library icon paths (Heroicons, Material, iconmonstr) that were
//      replaced by the drawn set on 2026-12-21/22: the checkmark and every
//      signature in STOCK_ICONS below. Use <Icon name="..."> from l4Icons.ts.
//      Brand logos in the social links are not stock icons and are not listed.
//   8. Hidden characters in page text: zero-width spaces and joiners, word
//      joiners, soft hyphens, stray byte-order marks, direction controls and
//      Unicode tag characters. AI tools and copy-paste leave these behind, and
//      some tools use them as invisible watermarks. Delete them in the source.
//      Narrow and regular no-break spaces typed as characters are counted as a
//      note only (French punctuation uses them on purpose).
//   9. Stock wording on article pages (What Are L4 articles, Signature
//      Collections, Indigenous Ancestors, newsletter articles): words and
//      constructions that AI tools lean on (journey, foster, delve, tapestry,
//      "not just ... but", em dashes and so on). Counted in the article title
//      and body only, not in the nav, cards or footer. Per page and in total.
//  10. Repeated paragraphs: a paragraph of 25+ words that appears on two or
//      more article pages. Blocks a shared component renders on purpose go in
//      SHARED_BLOCKS so they are not counted.
// Sections 6-10 must read 0 for a new article before it publishes (CLAUDE.md).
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

// Path signatures of the stock icons removed from src/ (one distinctive piece
// of each path). If one comes back, swap it for the drawn icon named here.
const STOCK_ICONS = [
  ["M5 13l4 4L19 7", "Heroicons check", "check"],
  ["M10 18a8 8 0 100-16 8 8 0 000 16zm3.707", "Heroicons solid check-circle", "check"],
  ["M9 5l7 7-7 7", "Heroicons chevron-right", "chevron-right"],
  ["M15 19l-7-7 7-7", "Heroicons chevron-left", "chevron-left"],
  ["M6 18L18 6M6 6l12 12", "Heroicons x", "close"],
  ["M13 7l5 5m0 0l-5 5m5-5H6", "Heroicons arrow-right", "arrow-right"],
  ["M17 8l4 4m0 0l-4 4m4-4H3", "Heroicons arrow-long-right", "arrow-right"],
  ["M12 10v6m0 0l-3-3m3 3l3-3m2 8H7", "Heroicons document-download", "download"],
  ["M13 10V3L4 14h7v7l9-11h-7z", "Heroicons bolt", "idea"],
  ["M9.663 17h4.673", "Heroicons light-bulb", "idea"],
  ["M9 12l2 2 4-4m5.618-4.016", "Heroicons shield-check", "shield"],
  ["M17 20h5v-2a3 3 0 00-5.356-1.857", "Heroicons user-group", "council"],
  ["M16 7a4 4 0 11-8 0 4 4 0 018 0z", "Heroicons user", "person"],
  ["M12 6.253v13", "Heroicons book-open", "book"],
  ["M14.828 14.828a4 4 0 01-5.656 0", "Heroicons emoji-happy", "smile"],
  ["M9.172 16.172a4 4 0 015.656 0", "Heroicons emoji-sad", "search"],
  ["M3 8l7.89 5.26", "Heroicons mail", "mail"],
  ["M3 5a2 2 0 012-2h3.28", "Heroicons phone", "phone"],
  ["M3 12l2-2m0 0l7-7 7 7", "Heroicons home", "lodge"],
  ["M21 21l-6-6m2-5a7 7 0 11-14 0", "Heroicons search", "search"],
  ["M13 16h-1v-4h-1m1-4h.01", "Heroicons information-circle", "info"],
  ["M5 3v4M3 5h4M6 17v4", "Heroicons sparkles", "roots"],
  ["M19 20H5a2 2 0 01-2-2V6", "Heroicons newspaper", "mail"],
  ["M7 7h.01M7 3h5", "Heroicons tag", "tag"],
  ["M12 8v4l3 3m6-3a9 9 0 11-18 0", "Heroicons clock", "clock"],
  ["M7 4v16M17 4v16", "Heroicons film", "film"],
  ["M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9", "Heroicons globe", "globe"],
  ["M12 18h.01M8 21h8", "Heroicons device-mobile", "mobile"],
  ["M3 15a4 4 0 004 4h9", "Heroicons cloud", "cloud"],
  ["M12 15v2m-6 4h12", "Heroicons lock-closed", "lock"],
  ["M4 16l4.586-4.586", "Heroicons photograph", "image"],
  ["M3.172 5.172a4 4 0 015.656 0L10 6.343", "Heroicons solid heart", "heart"],
  ["M14 10l-2 1m0 0l-2-1", "Heroicons cube", "play"],
  ["M9 5H7a2 2 0 00-2 2v12", "Heroicons clipboard", "list"],
  ["M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6", "Heroicons external-link", "external"],
  ["M4 6h16M4 10h16M4 14h16M4 18h16", "Heroicons menu", "list"],
  ["M8 5v14l11-7z", "Material play", "play"],
  ['x="6" y="5" width="4" height="14" rx="1"', "Material pause bars", "pause"],
  ["M6 17h3l2-4V7H5v6h3z", "Material format-quote", "quote"],
  ["M0 3v18h24v-18h-24z", "iconmonstr email", "mail"],
  ["M6.188 8.719", "iconmonstr link", "link"],
];

function checkStockIcons(htmlByFile) {
  const found = [];
  const pages = new Set();
  for (const [sig, label, swap] of STOCK_ICONS) {
    const on = [];
    for (const [f, html] of htmlByFile) {
      const n = html.split(sig).length - 1;
      if (n) { on.push(`${rel(f)} (${n})`); pages.add(rel(f)); }
    }
    if (on.length) found.push(`${label} -> <Icon name="${swap}">: ${on.slice(0, 3).join(", ")}${on.length > 3 ? ` (+${on.length - 3} more)` : ""}`);
  }
  line(`7. Stock icon paths: ${found.length} of ${STOCK_ICONS.length} known signatures, on ${pages.size} pages`);
  for (const h of found) line(`     - ${h}`);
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

// ---- Article pages (sections 9 and 10) ----------------------------------
// Article routes in dist/: /whatarel4/<slug>/, /signature-collections/<slug>/,
// /ancestors/<slug>/ and /newsletters/<volume>/<slug>/. Listing pages
// (numbered pages, archive/) are left out.
const ARTICLE_ROUTE = /^(?:(?:whatarel4|signature-collections|ancestors)\/(?!archive\/)[^/]*[a-z][^/]*|newsletters\/(?!archive\/)[^/]+\/[^/]+)\/index\.html$/;

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "\u2014", ndash: "\u2013",
  rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201D", ldquo: "\u201C", hellip: "\u2026", copy: "\u00A9" };
const decode = (t) => t
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
const textOf = (html) => decode(html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

// The article itself: the <h1> plus the first "prose" block (balanced <div>s).
function articleHtml(html) {
  const h1 = (html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/i) || [""])[0];
  const open = html.match(/<div\b[^>]*class="[^"]*\bprose\b[^"]*"[^>]*>/i);
  if (!open) {
    const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    return h1 + (main ? main[1] : "");
  }
  const tag = /<\/?div\b[^>]*>/gi;
  tag.lastIndex = open.index + open[0].length;
  let depth = 1;
  let m;
  while (depth > 0 && (m = tag.exec(html))) depth += m[0][1] === "/" ? -1 : 1;
  return h1 + html.slice(open.index, m ? m.index : html.length);
}

const articles = (htmlByFile) => [...htmlByFile]
  .filter(([f]) => ARTICLE_ROUTE.test(rel(f).split("\\").join("/")))
  .map(([f, html]) => [rel(f).replace(/index\.html$/, ""), articleHtml(html)]);

const STOCK_WORDS = [
  ["journey", /\bjourneys?\b/gi],
  ["foster", /\bfoster(?:s|ed|ing)?\b/gi],
  ["vibrant", /\bvibrant(?:ly)?\b/gi],
  ["profound", /\bprofound(?:ly)?\b/gi],
  ["crucial", /\bcrucial(?:ly)?\b/gi],
  ["embark", /\bembark(?:s|ed|ing)?\b/gi],
  ["delve", /\bdelv(?:e|es|ed|ing)\b/gi],
  ["tapestry", /\btapestr(?:y|ies)\b/gi],
  ["testament to", /\btestament to\b/gi],
  ["pivotal", /\bpivotal\b/gi],
  ["seamless", /\bseamless(?:ly)?\b/gi],
  ["unlock", /\bunlock(?:s|ed|ing)?\b/gi],
  ["navigate", /\bnavigat(?:e|es|ed|ing)\b/gi],
  ["landscape", /\blandscapes?\b/gi],
  ["moreover", /\bmoreover\b/gi],
  ["furthermore", /\bfurthermore\b/gi],
  ["not just/only/merely ... but", /\bnot (?:just|only|merely)\b[^.!?;:]{0,120}?\bbut\b/gi],
  ["more than a tool", /\bmore than (?:just )?a tool\b/gi],
  ["em dash", /\u2014/g],
];

function checkStockWording(htmlByFile) {
  const list = articles(htmlByFile);
  const totals = new Map();
  const perPage = [];
  for (const [page, html] of list) {
    const text = textOf(html);
    const counts = [];
    for (const [label, re] of STOCK_WORDS) {
      const n = (text.match(re) || []).length;
      if (n) {
        counts.push([label, n]);
        totals.set(label, (totals.get(label) || 0) + n);
      }
    }
    const sum = counts.reduce((a, [, n]) => a + n, 0);
    if (sum) perPage.push([page, sum, counts.sort((a, b) => b[1] - a[1])]);
  }
  const total = [...totals.values()].reduce((a, b) => a + b, 0);
  line(`9. Stock wording on article pages: ${total} on ${perPage.length} of ${list.length} articles`);
  if (totals.size) line(`   Totals: ${[...totals].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ")}`);
  for (const [page, sum, counts] of perPage.sort((a, b) => b[1] - a[1]).slice(0, 15)) {
    line(`     - ${page}: ${sum} (${counts.slice(0, 5).map(([k, n]) => `${k} ${n}`).join(", ")})`);
  }
  if (perPage.length > 15) line(`     ... and ${perPage.length - 15} more pages`);
}

// Blocks that a shared component (or a standard closing) prints on purpose.
// Matched against the normalized paragraph (lowercase, single spaces).
const SHARED_BLOCKS = [
  "reach out to us to explore how our platform can support your language teaching goals",
];
const normPara = (t) => t.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, " ").trim();

function checkRepeatedParagraphs(htmlByFile) {
  const list = articles(htmlByFile);
  const seen = new Map(); // normalized paragraph -> { text, pages: Set }
  for (const [page, html] of list) {
    for (const m of html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
      const text = textOf(m[1]);
      if (text.split(" ").length < 25) continue;
      const key = normPara(text);
      if (!seen.has(key)) seen.set(key, { text, pages: new Set() });
      seen.get(key).pages.add(page);
    }
  }
  let ignored = 0;
  const repeats = [];
  for (const [key, { text, pages }] of seen) {
    if (pages.size < 2) continue;
    if (SHARED_BLOCKS.some((b) => key.includes(b))) { ignored++; continue; }
    repeats.push([text, [...pages].sort()]);
  }
  line(`10. Repeated paragraphs (25+ words on 2+ article pages): ${repeats.length}` +
    ` (${ignored} known shared block${ignored === 1 ? "" : "s"} skipped)`);
  for (const [text, pages] of repeats.sort((a, b) => b[1].length - a[1].length).slice(0, 15)) {
    line(`     - "${text.slice(0, 90)}..." on ${pages.length} pages: ${pages.slice(0, 4).join(", ")}${pages.length > 4 ? ` (+${pages.length - 4} more)` : ""}`);
  }
  if (repeats.length > 15) line(`     ... and ${repeats.length - 15} more`);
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
  line("");
  checkStockWording(htmlByFile);
  line("");
  checkRepeatedParagraphs(htmlByFile);
}

main().catch((err) => {
  console.log(`slop-check could not finish: ${err.message}`);
}).finally(() => process.exit(0));
