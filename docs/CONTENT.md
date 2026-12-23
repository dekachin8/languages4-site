# Content rules

## Every new article gets the de-slop pass (2026-12-22, Tim's yes)

Applies to every new Languages 4 article: What Are L4 articles, Signature Collections,
Indigenous Ancestors profiles and newsletter articles (`src/content/**`).

1. Run the de-slop pass on the draft (the `slopmonster` skill: lint for AI tells,
   rewrite, check with a second model, lint again).
2. Build and run the checks:

   ```sh
   npm run build
   npm run slop-check       # report on dist/
   npm run check:spelling   # cspell + "Language 4" + lowercase "indigenous"
   ```

3. The article must show **0** for its page on slop-check sections 6-10 (emoji, stock
   icon paths, hidden characters, stock wording, repeated paragraphs) and **0** spelling
   findings for its file before it publishes.

Both checks are report-only: they never fail CI or the Netlify build, so this gate is on
the author or agent. Older articles still show findings; fix them as they are touched.

Notes:
- A correct word cspell does not know (a name, a place, a word in an Indigenous
  language) goes in `cspell-words.txt` after you check its spelling in the source.
  Never add a misspelling to make the count go to 0.
- A paragraph that a shared component prints on purpose goes in `SHARED_BLOCKS` in
  `scripts/slop-check.mjs`. Copying a paragraph from another article does not.
- Icons come from the drawn set in `src/utils/l4Icons.ts` (`<Icon name="...">`), never
  emoji or stock icon libraries.
