# Soundfuel Website Color Guide

Use this palette when applying the approved UI preview theme across Soundfuel. It combines the Cloudflare-inspired orange and warm dark neutrals with Soundfuel’s cream FAQ and footer sections, black action labels, and medium-weight buttons.

The reference implementation is [preview tokens](../src/app/ui-preview/tokens.ts), [preview styles](../src/app/ui-preview/preview.module.css), and [preview components](../src/app/ui-preview/PreviewCatalog.tsx). The main website applies this palette through the RGB-channel tokens in [global styles](../src/app/globals.css) and the [Tailwind configuration](../tailwind.config.ts).

## Color palette

| Role | Color code | Apply to |
| --- | --- | --- |
| Page background | `#151414` | Main canvas, hero, dark section backgrounds |
| Panel background | `#191817` | Menus, inputs, sheets, player surfaces |
| Raised background | `#2A2927` | Elevated controls, selected tabs, subtle hover fills |
| Main text on dark | `#F0E3DE` | Headings, body text, navigation on dark surfaces |
| Secondary text on dark | `#9A9390` | Metadata, supporting copy, placeholders |
| Primary orange | `#FF5E1F` | Primary buttons, brand accents, hero “sound” word and underline |
| Orange hover | `#FF7038` | Hover state of an orange action |
| Orange pressed | `#FF4801` | Pressed state of an orange action |
| Text on orange | `#000000` | Orange button labels and icons |
| Warm white surface | `#FFFBF5` | Light category cards and quote cards |
| FAQ and footer cream | `#FFF5ED` | Both FAQ and footer section backgrounds |
| Main text on light | `#151414` | FAQ text and headings, light card text |
| Secondary text on light | `#2A2927` | FAQ answers, light card supporting copy |
| Footer text | `#000000` | Footer headings, copy, links, input text and placeholder |
| Deep orange | `#D63C01` | Small orange text on warm white cards |
| Border on dark | `#F0E3DE20` | Quiet outlines and dividers; final `20` is hexadecimal alpha, about 12.5% opacity |
| Focus ring on dark | `#D4D4D4` | Keyboard focus on dark surfaces |
| Focus ring on light | `#151414` | Keyboard focus in FAQ, footer and light cards |

Keep `#FFF5ED` and `#FFFBF5` as separate roles. The FAQ and footer share the exact cream value; other light cards use the warm white value.

## Component rules

| Component | Default | Hover or active behavior |
| --- | --- | --- |
| Primary button | Orange fill, black label, `font-weight: 500` | Hover `#FF7038`; press `#FF4801` |
| Secondary button on dark | Transparent fill, off-white label, quiet border, weight `500` | Raised fill on hover; panel fill on press |
| FAQ | Cream `#FFF5ED`, dark headings and answers | Keep the cream background when an answer opens |
| Footer | Cream `#FFF5ED`, pure black text | Underline links on hover |
| Hero emphasis | Orange word “sound” | Preserve the curved orange underline |
| Listing title and artist link | Inherit the surrounding text color | Underline on hover; keep the title color unchanged |
| Artwork play control | Frosted white disc with an orange icon | Keep its contrast treatment separate from filled orange buttons |

Use medium weight `500` for button labels, including primary, secondary, compact and player purchase buttons. Heading weights can remain heavier. Black text applies to filled orange actions and the footer; text on dark surfaces stays off-white or muted.

## Reusable CSS tokens

These variables use full CSS color values. Apply them to a theme wrapper or the document root, then use the component classes below as patterns for the existing selectors.

```css
.sf-theme {
  color-scheme: dark;
  --sf-canvas: #151414;
  --sf-panel: #191817;
  --sf-raised: #2A2927;
  --sf-text: #F0E3DE;
  --sf-text-secondary: #9A9390;
  --sf-accent: #FF5E1F;
  --sf-accent-hover: #FF7038;
  --sf-accent-pressed: #FF4801;
  --sf-on-accent: #000000;
  --sf-warm-white: #FFFBF5;
  --sf-cream: #FFF5ED;
  --sf-ink: #151414;
  --sf-ink-secondary: #2A2927;
  --sf-footer-text: #000000;
  --sf-accent-on-warm-white: #D63C01;
  --sf-line: #F0E3DE20;
  --sf-focus-dark: #D4D4D4;
  --sf-focus-light: #151414;

  background: var(--sf-canvas);
  color: var(--sf-text);
}

.sf-button {
  font: inherit;
  font-weight: 500;
  min-height: 3rem;
  padding: .75rem 1.5rem;
  border: 0;
  border-radius: 999px;
  background: var(--sf-accent);
  color: var(--sf-on-accent);
}

@media (hover: hover) and (pointer: fine) {
  .sf-button:hover:not(:disabled) {
    background: var(--sf-accent-hover);
  }
}

.sf-button:active:not(:disabled) {
  background: var(--sf-accent-pressed);
}

.sf-button-secondary {
  font: inherit;
  font-weight: 500;
  background: transparent;
  color: var(--sf-text);
  border: 1px solid var(--sf-line);
}

@media (hover: hover) and (pointer: fine) {
  .sf-button-secondary:hover:not(:disabled) {
    background: var(--sf-raised);
  }
}

.sf-button-secondary:active:not(:disabled) {
  background: var(--sf-panel);
}

.sf-faq,
.sf-footer {
  color-scheme: light;
  background: var(--sf-cream);
}

.sf-faq { color: var(--sf-ink); }
.sf-faq p { color: var(--sf-ink-secondary); }

.sf-footer { color: var(--sf-footer-text); }
.sf-footer :is(p, a, button, input, h2) { color: inherit; }
.sf-footer input::placeholder { color: var(--sf-footer-text); opacity: 1; }

.sf-theme :focus-visible {
  outline: 2px solid var(--sf-focus-dark);
  outline-offset: 3px;
}

:is(.sf-faq, .sf-footer) :focus-visible {
  outline-color: var(--sf-focus-light);
}
```

The secondary button example supplies its colors and weight; reuse the primary button’s size and shape or the existing shared control sizing. Keep nested button labels at weight `500` so an inner `strong` element does not make them bold.

## Applying the palette to the existing website

The existing Tailwind configuration expects space-separated RGB channels inside variables such as `--canvas`. Keep that format when updating [global styles](../src/app/globals.css). A hex value in those variables would produce invalid expressions such as `rgb(#151414)`.

| Existing global variable | Target RGB channels | Target role |
| --- | --- | --- |
| `--canvas` | `21 20 20` | Page background |
| `--panel` | `25 24 23` | Panel background |
| `--raised` | `42 41 39` | Raised background |
| `--field` | `25 24 23` | Input background, using the panel color |
| `--foreground` | `240 227 222` | Main text on dark |
| `--secondary` and `--muted` | `154 147 144` | Supporting text on dark |
| `--accent` and `--accent-light` | `255 94 31` | Primary orange |
| `--accent-hover` | `255 112 56` | Orange hover |
| `--accent-pressed` | `255 72 1` | Orange pressed |
| `--on-accent` | `0 0 0` | Black labels on orange |
| `--cream` | `255 245 237` | FAQ and footer cream |
| `--ink` | `21 20 20` | Main text on light |
| `--slate` | `42 41 39` | Secondary text on light |
| `--accent-ink` | `214 60 1` | Deep orange on warm white |

For the exact translucent border, use a separate full-color property such as `--sf-line: #F0E3DE20` and consume it directly with `border-color: var(--sf-line)`. The existing `--line` is an opaque RGB channel token. An approximate opaque match over the canvas is `48 46 45` (`#302E2D`); use the translucent property when the border must adapt to different surfaces.

When applying the theme, keep footer text explicitly black and give light cards their separate `#FFFBF5` surface token. Update hardcoded accent shades in [Tailwind configuration](../tailwind.config.ts) and component styles alongside the global variables. Use the preview’s semantic roles to avoid maintaining independent palettes for buttons, cards and the player.

## Contrast reference

These ratios are calculated from the solid color pairs using the repository’s WCAG contrast formula.

| Text and background | Contrast ratio |
| --- | --- |
| Black on primary orange | `6.87:1` |
| Black on orange hover | `7.63:1` |
| Black on orange pressed | `6.18:1` |
| Black on FAQ and footer cream | `19.54:1` |
| Main off-white text on the dark canvas | `14.66:1` |
| Secondary text on the dark canvas | `6.09:1` |

Use black or dark ink for normal text on the FAQ and footer cream. Deep orange `#D63C01` reaches only `4.34:1` on `#FFF5ED`, below the `4.5:1` target for normal text; reserve that orange text role for the warmer white `#FFFBF5` cards where the preview checks it. Recheck contrast when changing opacity, imagery or the surface behind text.

## Application checks

- FAQ and footer backgrounds both resolve to `rgb(255, 245, 237)`.
- Footer copy, links and placeholders resolve to `rgb(0, 0, 0)`.
- Orange buttons use black labels at weight `500` in every interaction state.
- Secondary buttons remain readable on their surrounding surfaces.
- Hero emphasis retains the orange word and curved underline.
- Keyboard focus remains visible on both dark and cream surfaces.
- Run the project verification commands after applying the theme to application code: `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`.
