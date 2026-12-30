# Soundfuel account and legal pages — design QA

final result: passed

## Target and scope

This is an intentional redesign of the existing Soundfuel code, not a pixel-for-pixel clone of Apple or of the previous pages. The visual source is Soundfuel's existing Sora typography, charcoal/orange tokens, shared navigation and original account/legal screens. The requested Apple Design skill supplies restraint, clear grouping, immediate press feedback, progressive disclosure and accessibility principles. Legal body text, consent scope, authentication and payment APIs are unchanged by this design pass.

Source visual truth directory:
`C:/Users/XFMK5Y6/.codex/visualizations/2026/10/11/01a12c15-cd63-7cf3-a7ac-022e6651262f/`

Source captures: `legal-before-seller-1440.png`, `legal-before-account-1440.png`, `legal-before-terms-1440.png`, `legal-before-privacy-1440.png`.

Implementation captures: `soundfuel-seller-1440.png`, `soundfuel-account-1440.png`, `soundfuel-terms-1440.png`, `soundfuel-privacy-1440.png`, plus corresponding `-390.png` mobile captures. Intermediate responsive evidence is in `legal-after-*-1024.png`, `legal-after-*-768.png` and the full mobile form captures `legal-after-*-390-full.png`.

## Comparison conditions

- Desktop: 1440 × 1080 CSS pixels, device scale factor 1, screenshots 1440 × 1080 pixels. Mobile: 390 × 844, scale factor 1. No density conversion.
- Additional 768 and 1024 pixel width browser checks; no horizontal document overflow on any of the four screens.
- Protected account components use fictional fixtures at a development-only local route. They do not impersonate a real signed-in account, query account data or bypass authentication on the production routes.
- Forms start empty and consent unchecked. Legal pages retain the actual draft indicator because local publication facts are not configured; the redesign does not disguise unpublished documents as effective policies.
- Source and implementation account/terms screenshots were opened together in the same comparison input. Changes in hierarchy and layout are intentional. Mobile implementation screenshots were inspected separately at native capture size.
- Focused review covered the readable consent labels, form fields, document links, call-to-action and legal navigation in the full-resolution screenshots; no image crop or reconstructed UI was used.

## Comparison history and resolved findings

1. **P2 — mobile buyer consent was too far below the fold.** Initial `legal-after-account-390.png` had desktop-style progress steps and a redundant cancel link above the form. Removed the redundant link, hid the non-essential progress summary on phones and reduced mobile heading/spacing. Post-fix `soundfuel-account-390.png` brings the primary action into the first viewport at 390 × 844 without hiding any consent or document links. The top Back link remains available.
2. **P2 — long document outlines could exceed shorter desktop windows.** Constrained the sticky contents panel to viewport height with its own scrollbar; mobile uses a native-button disclosure rather than a tall sidebar. All section links remain accessible. Captures and mobile anchor interaction passed after the change.
3. **Capture consistency, not a product defect.** Reused headless Chrome pages intermittently failed to paint sticky chrome in screenshots despite correct visible header geometry. Final captures use fresh pages and record the header's 68-pixel visible bounds. The redesigned content was also inspected independently of shared chrome.

## Required fidelity surfaces

- **Fonts and typography:** existing Sora is preserved, with tighter display tracking, smaller optical heading scale on phones and comfortable legal-body leading. Long headings and labels wrap without truncation.
- **Spacing and layout:** existing forms become bounded two-column layouts on monitors and single-column flows on phones; fields are grouped by task. No content collisions or viewport overflow observed.
- **Colors and tokens:** all new styling uses Soundfuel's existing semantic tokens; orange remains the primary action and black remains its label color. Existing contrast tests pass. No decorative gradient or new brand palette.
- **Assets and icons:** no new raster artwork is needed. Existing Soundfuel brand assets and the established Lucide library are preserved, with consistent small utility icons rather than decorative illustrations.
- **Copy and content:** buyer and seller flows remain separate; no seller verification fields appear in buyer consent. Required information remains explicit, including the commission rounding, payout timing, private-data notice, seller authorization and legal draft status. Full legal document HTML is unchanged.

## Browser interactions checked

- Empty seller fields and unchecked consent do not submit.
- Address blur validation is visible and clears when corrected.
- Seller agreement disclosure expands; document links open in a new tab.
- Mocked failed seller save exposes an alert; retry exposes saved feedback.
- Buyer submits only `accepted` and `version`, handles failure/retry, and uses the existing return navigation.
- Mobile Privacy contents expands, navigates to Your rights and collapses.
- Reduced-motion preference removes meaningful transition motion.
- No browser page errors during the capture and interaction run. All save responses were intercepted; no database writes or payment calls.

## Residual limits

- These screenshots verify presentation and mocked network outcomes, not live identity verification, Cashfree payment or signed-in database integration. Database verification remains with CI as previously requested.
- The earlier legal disclosure launch-review item remains unchanged; a visual redesign is not legal approval.
- No production deployment performed and no user-owned UI preview files modified.

## Implementation checklist

- [x] Keep buyer/seller consent separate and preserve authorization checks.
- [x] Use the shared theme and responsive layouts.
- [x] Keep explicit consent, loading/error/retry and success feedback.
- [x] Preserve full legal wording; derive navigation from existing headings.
- [x] Capture and inspect desktop/mobile screens; test primary interactions.
- [x] Confirm local-only visual fixtures are gated off in production.

## Final code verification

- `npm test`: 161 passed, 0 failed.
- `npm run typecheck`: passed.
- `npm run build`: passed, including type and lint checks; existing image-element warnings only.
- `npm run test:smoke`: passed, including production 404 for the local visual review route.
- No database tests or test writes against the configured database; those remain for CI.
