// l4Icons.ts
// The Languages 4 icon set (v0, 2026-12-21). Drawn once, by hand, on a 24-unit grid,
// to replace emoji and stock icon paths (AI-tells fix, Tim 12/21: "the checkmark icon
// throughout looks pretty suss"). Exports for content work live in the market library:
// ~/shared/market/ops/content-system/library/languages4-icons/ (re-export, never hand-edit).
//
// Colors: ink = L4 Main Teal #183e4b (currentColor), accent = L4 Orange #c7522a.
// Three looks from the same drawing:
//   "mixed" (default, Tim 12/22: "mostly outlines, but with some soft fills")
//           outlines, with the pale teal fill only on the icons marked mixed
//           (the closed "container" shapes: mail, backpack, briefcase, book,
//           lodge, pot, heart). Chat, kite, leaf, roots and fire stay outlines
//           (Tim named them as looking great).
//   "line"  outlines only, orange accent
//   "soft"  every icon's outlines over a pale teal fill (#dbeef2, primary-100)
// Pieces marked B get the soft fill; pieces marked AF/AS are the accent (fill / stroke).

export type IconStyle = 'line' | 'soft' | 'mixed';
export const DEFAULT_ICON_STYLE: IconStyle = 'mixed';

const B = 'style="fill:var(--l4-icon-fill,none)"';
const AF = 'style="fill:var(--l4-icon-accent,#c7522a)"';
const AS = 'style="stroke:var(--l4-icon-accent,#c7522a)"';

export const ICONS: Record<string, { label: string; body: string; mixed?: boolean }> = {
  check: {
    label: 'Check',
    body: `<circle cx="12" cy="12" r="9" ${B}/><path d="M7.75 12.25l2.9 2.9 5.6-6.15" ${AS} stroke-width="2.1"/>`,
  },
  mail: {
    label: 'Newsletter',
    mixed: true,
    body: `<rect x="3" y="5.5" width="18" height="13" rx="2" ${B}/><path d="M3.75 7.25l8.25 6.25 8.25-6.25" ${AS}/>`,
  },
  backpack: {
    label: 'School words',
    mixed: true,
    body: `<path d="M9 7.5V5.75a3 3 0 0 1 6 0V7.5"/><rect x="5" y="7.5" width="14" height="13.5" rx="3.5" ${B}/><rect x="8.25" y="13.5" width="7.5" height="4.75" rx="1.4" ${AF}/><path d="M8.25 11h7.5"/>`,
  },
  briefcase: {
    label: 'Work words',
    mixed: true,
    body: `<path d="M9 8V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5V8"/><rect x="3.5" y="8" width="17" height="12" rx="2.5" ${B}/><path d="M3.5 13.25h6.75M13.75 13.25h6.75"/><rect x="10.25" y="11.75" width="3.5" height="3" rx="0.8" ${AF}/>`,
  },
  chat: {
    label: 'Daily conversation',
    body: `<path d="M4.5 2.75h9a2 2 0 0 1 2 2v4.5a2 2 0 0 1-2 2H8.75L5.5 13.75v-2.5h-1a2 2 0 0 1-2-2v-4.5a2 2 0 0 1 2-2z" ${B}/><path d="M11 12.75h8.5a2 2 0 0 1 2 2v3.5a2 2 0 0 1-2 2h-.5v2.25l-3.25-2.25H11a2 2 0 0 1-2-2v-3.5a2 2 0 0 1 2-2z" ${AF}/>`,
  },
  kite: {
    label: 'Play and games',
    body: `<path d="M12 2.5l6.5 7-6.5 8.5-6.5-8.5z" ${B}/><path d="M12 2.5l6.5 7H12z" ${AF}/><path d="M5.5 9.5h13M12 2.5V18"/><path d="M12 18c-1.2 1.2 1.2 2.1 0 3.5" /><path d="M10.6 19.6l-1.3.7M13.4 20.4l1.3.7" ${AS}/>`,
  },
  fish: {
    label: 'Land and water practices',
    body: `<path d="M20.5 12c-2.6 3.9-7.6 5.3-11.6 2.9L5 17.75V6.25L8.9 9.1c4-2.4 9-1 11.6 2.9z" ${B}/><path d="M12.75 9.5c.9 1.5.9 3.5 0 5"/><circle cx="16.5" cy="11.25" r="1.25" ${AF} stroke="none"/>`,
  },
  leaf: {
    label: 'Seasons',
    body: `<path d="M5.5 18.5C5.5 10 10 5 19 5c0 9-5 13.5-13.5 13.5z" ${AF}/><path d="M5.5 18.5L13.5 10.5M3.5 20.5l2-2"/>`,
  },
  book: {
    label: 'Stories and legends',
    mixed: true,
    body: `<path d="M12 6.5C10 5 7 4.5 3 5v13.5c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5z" ${B}/><path d="M12 6.5V20"/><path d="M15.5 5v6l1.5-1.1 1.5 1.1V4.75" ${AF}/>`,
  },
  voice: {
    label: 'Oral histories',
    body: `<circle cx="8" cy="8" r="3.5" ${B}/><path d="M2.5 20.5c0-3.6 2.5-6.25 5.5-6.25s5.5 2.65 5.5 6.25" ${B}/><path d="M15.75 6.25c1.3 1.4 1.3 3.6 0 5M18.75 4c2.6 2.7 2.6 7.3 0 10" ${AS}/>`,
  },
  roots: {
    label: 'Cultural heritage',
    body: `<path d="M12 9.5C12 6.75 10 4.5 6.75 4.5c0 2.75 2 5 5.25 5z" ${AF}/><path d="M12 8.25c0-2.75 2-5 5.25-5 0 2.75-2 5-5.25 5z" ${AF}/><path d="M12 13.5V8.25M5 13.75c2.3-.5 4.6-.75 7-.75s4.7.25 7 .75"/><path d="M12 13.5v6.5M12 15.5c-1 1.5-2.5 2.6-4.25 3.1M12 15.5c1 1.5 2.5 2.6 4.25 3.1" stroke-width="1.5"/>`,
  },
  family: {
    label: 'Family roles',
    body: `<circle cx="5.75" cy="6.5" r="2.4" ${B}/><circle cx="18.25" cy="6.5" r="2.4" ${B}/><path d="M2.25 20.5c0-4.1 1.55-6.75 3.5-6.75s3.5 2.65 3.5 6.75M14.75 20.5c0-4.1 1.55-6.75 3.5-6.75s3.5 2.65 3.5 6.75" ${B}/><circle cx="12" cy="13" r="1.8" ${AF}/><path d="M9.9 20.5c0-2.3.95-3.75 2.1-3.75s2.1 1.45 2.1 3.75"/>`,
  },
  council: {
    label: 'Leadership and governance',
    body: `<circle cx="12" cy="12" r="2.6" ${AF}/><circle cx="20.00" cy="12.00" r="1.4" ${B}/><circle cx="17.66" cy="17.66" r="1.4" ${B}/><circle cx="12.00" cy="20.00" r="1.4" ${B}/><circle cx="6.34" cy="17.66" r="1.4" ${B}/><circle cx="4.00" cy="12.00" r="1.4" ${B}/><circle cx="6.34" cy="6.34" r="1.4" ${B}/><circle cx="12.00" cy="4.00" r="1.4" ${B}/><circle cx="17.66" cy="6.34" r="1.4" ${B}/>`,
  },
  lodge: {
    label: 'Community structure',
    mixed: true,
    body: `<path d="M5 9.75V20.5h14V9.75" ${B}/><path d="M2.75 11.25L12 4l9.25 7.25"/><path d="M10 20.5v-4.75a2 2 0 0 1 4 0v4.75z" ${AF}/>`,
  },
  pot: {
    label: 'Arts and crafts',
    mixed: true,
    body: `<path d="M8 3.75h8M9.25 3.75v2.75C6.25 8 4.5 10.5 4.5 13.5c0 4 3.25 6.75 7.5 6.75s7.5-2.75 7.5-6.75c0-3-1.75-5.5-4.75-7V3.75" ${B}/><path d="M5.25 11.75l1.9 1.9 1.9-1.9 1.95 1.9L12.9 11.75l1.95 1.9 1.95-1.9 1.9 1.9" ${AS} stroke-width="1.5"/>`,
  },
  fire: {
    label: 'Ceremonies and protocols',
    body: `<path d="M12 21c-3.9 0-6.5-2.6-6.5-6 0-4 3.6-6 4.1-10.25 2.4 1.5 3.9 3.9 3.9 6.4 1-.9 1.5-2 1.5-3.4 2 1.6 3.5 4.4 3.5 7.25 0 3.4-2.6 6-6.5 6z" ${B}/><path d="M12 21c-1.75 0-3-1.15-3-2.75 0-2 1.75-3.1 2.2-5 1.65 1 3.8 2.8 3.8 5 0 1.6-1.25 2.75-3 2.75z" ${AF}/>`,
  },
  heart: {
    label: 'Cultural continuity',
    mixed: true,
    body: `<path d="M12 20s-7.75-4.6-7.75-10.25A4.25 4.25 0 0 1 12 7.4a4.25 4.25 0 0 1 7.75 2.35C19.75 15.4 12 20 12 20z" ${B}/><path d="M8.25 10.25a1.75 1.75 0 0 1 1.75-1.75" ${AS}/>`,
  },
};

export type IconName = keyof typeof ICONS;

/** One icon as an SVG string. Ink is currentColor; size in px (or any CSS length). */
export function iconSvg(name: string, opts: { style?: IconStyle; size?: number | string; title?: string; cls?: string } = {}): string {
  const icon = ICONS[name];
  if (!icon) throw new Error(`l4Icons: no icon named "${name}"`);
  const style = opts.style ?? DEFAULT_ICON_STYLE;
  const size = opts.size ?? 24;
  const filled = style === 'soft' || (style === 'mixed' && icon.mixed);
  const fill = filled ? '--l4-icon-fill:#dbeef2;' : '';
  const a11y = opts.title ? `role="img" aria-label="${opts.title}"` : 'aria-hidden="true"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="${opts.cls ?? ''}" style="${fill}" ${a11y}>${icon.body}</svg>`;
}
