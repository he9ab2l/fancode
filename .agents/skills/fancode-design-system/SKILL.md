---
name: fancode-design-system
description: Enforce fancode's Atlassian-based Design System (DESIGN.md), unified Design Tokens, layout grid, spacing scale, typography, elevation, and mandatory browser visual QA workflow whenever creating or modifying any frontend page or UI component in fancode.
---

# fancode Frontend Design & Visual QA Skill

Use this skill **before and after** creating or modifying any frontend page, layout, or UI component in `fancode`.

## Phase 1: Mandatory Pre-Edit Checklist

Before writing any JSX or CSS:

1. **Read authoritative references**:
   - Read `DESIGN.md` in the repository root (the sole source of truth for grid, spacing, typography, color, elevation, radius, and breakpoints).
   - Read `AGENTS.md` for copywriting, honest judging boundaries, accessibility, and performance rules.
2. **Classify the page grid mode** (Atlassian Design System):
   - `Fixed-wide` (`.fc-grid-wide`, max `1232px` inner): dashboards, lists, tables, problem banks, stats.
   - `Fixed-narrow` (`.fc-grid-narrow`, max `800px` inner): settings, long-form reading, single-column forms.
   - `Fluid` (`AppShell flush`): IDE workspaces, playgrounds, whiteboards.
3. **Lock down Design Tokens (ZERO arbitrary values)**:
   - **Spacing**: Strictly 8px base / 4px sub-grid (`0, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80px` via `--space-*` or standard Tailwind `0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20`). Never use `3px`, `5px`, `7px`, `9px`, `10px`, `11px`, `14px`, `18px`, `h-6.5`, `pb-3.5`.
   - **Typography**: Strictly `text-[length:var(--text-micro)]` (11px/16px), `text-[length:var(--text-xs)]` (12px/16px), `text-[length:var(--text-sm)]` (13px/20px), `text-[length:var(--text-base)]` (14px/20px), `text-[length:var(--text-md)]` (16px/24px), `text-[length:var(--text-lg)]` (20px/28px), `text-[length:var(--text-xl)]` (24px/32px), `text-[length:var(--text-display)]`. Always include the `length:` prefix (Tailwind v4 compiles bare CSS-var `text-[...]` to `color:` instead of `font-size:`). Never invent `10.5px`, `11.5px`, `12.5px`, `13.5px`, `15px`, `21px`. Apply `.num` (`tabular-nums`) to every number, ID, timestamp, timer, and ratio.
   - **Radius**: Strictly `--radius-xs` through `--radius-full` (e.g., `rounded-[var(--radius-md)]`). Never hardcode `rounded-[5px]`, `rounded-[7px]`, `rounded-[10px]`, `rounded-[12px]`.
   - **Control heights**: Strictly `h-7 (28px)`, `h-8 (32px default)`, `h-9 (36px)`, `h-10 (40px)`. Adjacent controls in the same toolbar row MUST share the exact same height.
   - **Elevation**: Strictly 4 flat tiers (`--surface-sunken`/`--bg`, `--surface-default`/`--surface`, `--surface-raised`/`--surface-2`, `--surface-overlay` paired with `--shadow-overlay`). Never nest bordered cards inside standard pages. Never use `backdrop-blur` (glassmorphism), heavy drop shadows, or Emoji icons.
   - **Single primary action per region**: Maximum ONE solid `--accent` button per action zone. Use `SegmentedControl`, `Select`, or `UnderlineTabBar` for switches/filters.
   - **Motion**: Explicit transition properties only (`background-color`, `border-color`, `color`, `transform`, `opacity`) using `--m-ease` and `--m-in / --m-state / --m-sheet / --m-close`. NEVER use `transition-all`.
   - **Accessibility & Safety**: Keep `:focus-visible` outlines (`2px` solid `--accent`, `2px` offset); label every form control; include `<DialogDescription>` on dialogs; gate all destructive actions behind `ConfirmDialog`; preserve WCAG AA contrast (>= 4.5:1) in both light and dark themes.

## Phase 2: Automated Static Token Audit

After editing frontend files, run a quick grep check to ensure no prohibited drift crept in:

```bash
rg -n "transition-all|backdrop-blur|text-\[(10\.5|11\.5|12\.5|13\.5|15|21)px\]|rounded-\[\d+px\]|h-6\.5|pb-3\.5" src/
```

Any matches MUST be replaced with canonical tokens from `DESIGN.md` before finishing.

## Phase 3: Mandatory Browser Rendering & Visual QA Loop

Whenever creating or modifying a page layout, navigation shell, or UI primitives:

1. **Ensure the app builds and serves cleanly**:
   - Run `npx tsc -b` and `npm test`.
   - Start a local preview/dev server as a daemon (`npm run dev` on `http://127.0.0.1:5180` or `npm run preview` on `http://127.0.0.1:5181`).
2. **Render and inspect in a real browser** across at least:
   - **Desktop (`1440×900`)** — Light mode & Dark mode.
   - **Mobile (`390×844`)** — Check overflow (`document.documentElement.scrollWidth <= window.innerWidth`), touch target clarity, header wrapping, and clean single/two-column reflow.
   - Key routes modified (e.g., `/`, `/overview`, `/workspace/001`, `/problems`, `/playground`, `/notes`, `/stats`, `/settings`).
3. **Visual Defect Checklist** (inspect every captured screenshot):
   - **Alignment**: Do buttons, inputs, selects, and segmented controls in the same row align horizontally and share heights? Do page headings, tabs, and lists share crisp vertical key lines?
   - **Whitespace**: Are related labels tight (`4–8px`) and distinct sections clearly separated (`24–32px`) without redundant horizontal rules or card-in-card boxing?
   - **Visual Hierarchy**: Is there only one clear focal action per view? Are titles, body copy, metadata, and `.num` values clearly tiered in weight and contrast in both light and dark modes?
   - **Mobile & Overflow**: Zero horizontal page scrollbar, zero clipped buttons/labels, clean wrapping of page headers and tabs.
   - **Console Cleanliness**: Zero runtime console errors or unhandled promise rejections.
4. **Auto-Fix & Re-Verify**:
   - If ANY visual defect, misalignment, contrast issue, clipping, or overflow is observed in screenshots, immediately fix the root cause in tokens/components/pages, rebuild/reload, and re-capture screenshots until clean.

## Phase 4: Delivery Gate

Before concluding any frontend change:
- `npx tsc -b` passes with 0 errors.
- `npm test` passes 100% (including `theme-css.test.ts` and `theme-tokens.test.tsx`).
- `npm run build` succeeds with clean lazy chunks.
- `DESIGN.md`, `docs/UI.md`, and `docs/ROADMAP.md` stay synchronized with the implementation.
