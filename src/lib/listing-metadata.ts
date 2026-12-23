import { z } from "zod";
import { singleLineString } from "./text";

export const listingMetadataSchema = z.object({
  title: singleLineString(2, 120),
  description: z.string().trim().max(2000).default(""),
  region: z.string().trim().max(80).default(""),
  instruments: z.string().trim().min(1).max(160),
  tags: z.array(z.string().trim().min(1).max(30)).min(1).max(12),
}).strict();
