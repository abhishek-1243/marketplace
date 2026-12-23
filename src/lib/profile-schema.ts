import { z } from "zod";
import { singleLineString } from "./text";
import { isHttpUrl } from "./web-url";

const optionalWebUrl = z.string().trim().max(1000).refine(isHttpUrl).or(z.literal("")).optional();
// Social fields are interpolated into fixed profile URLs, so only allow handle characters.
const socialHandle = z.string().trim().transform((value) => value.replace(/^@/, "")).pipe(z.string().regex(/^[A-Za-z0-9._-]{0,100}$/)).optional();

export const profileSchema = z.object({
  displayName: singleLineString(2, 80).optional(),
  bio: z.string().trim().max(300).optional(),
  genres: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
  profileImage: optionalWebUrl,
  banner: optionalWebUrl,
  instagram: socialHandle,
  youtube: socialHandle,
  spotify: socialHandle,
  otherLinks: optionalWebUrl,
  legalName: singleLineString(0, 120).optional(),
  phone: z.string().trim().max(30).optional(),
}).strict();
