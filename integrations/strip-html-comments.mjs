// Removes HTML comments from every built .html file in dist.
// Astro 5 has no config option for this (compressHTML only collapses
// whitespace), so it runs on the astro:build:done hook. Text inside
// <script>, <style>, <pre> and <textarea> is left alone, as are
// conditional comments (<!--[if ...]>).
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Raw-text blocks, plus every start tag so a "<!--" inside an attribute value is never touched.
const RAW_BLOCK = /<(script|style|pre|textarea)(?=[\s>])[^>]*>[\s\S]*?<\/\1\s*>|<[a-zA-Z][^<>]*>/gi;
const COMMENT = /<!--(?!\[if)[\s\S]*?-->/g;

export function stripComments(html) {
  let out = "";
  let last = 0;
  for (const m of html.matchAll(RAW_BLOCK)) {
    out += html.slice(last, m.index).replace(COMMENT, "") + m[0];
    last = m.index + m[0].length;
  }
  return out + html.slice(last).replace(COMMENT, "");
}

async function* htmlFiles(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) yield* htmlFiles(p);
    else if (entry.name.endsWith(".html")) yield p;
  }
}

export default function stripHtmlComments() {
  return {
    name: "strip-html-comments",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        let files = 0;
        let removed = 0;
        for await (const file of htmlFiles(fileURLToPath(dir))) {
          const html = await readFile(file, "utf8");
          const stripped = stripComments(html);
          if (stripped !== html) {
            removed += (html.match(COMMENT) || []).length - (stripped.match(COMMENT) || []).length;
            await writeFile(file, stripped);
            files++;
          }
        }
        logger.info(`removed ${removed} HTML comments from ${files} files`);
      },
    },
  };
}
