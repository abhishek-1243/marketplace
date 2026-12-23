import { z } from "zod";

// Line breaks, tabs, other control characters and bidirectional overrides. Names and titles are interpolated into
// line-based records (licence agreements), where any of these could forge or visually reorder a line.
const BREAKING = /[\p{Cc}\u2028\u2029\u202A-\u202E\u2066-\u2069]+/gu;

/** Collapses breaking characters and repeated spaces so a value always renders as one plain line. */
export const singleLine = (value: string) => value.replace(BREAKING, " ").replace(/ {2,}/g, " ").trim();

/** A trimmed, single-line string field with length limits applied after cleaning. */
export const singleLineString = (min: number, max: number) => z.string().transform(singleLine).pipe(z.string().min(min).max(max));
