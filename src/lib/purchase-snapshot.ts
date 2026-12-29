/** Rights and file keys come from the paid order, not a producer's mutable current licence plan. */
export function purchasedAsset(snapshot: unknown, assetType: string): { included: boolean; key: string | null } {
  const s = snapshot as { files?: Record<string, unknown>; assets?: Record<string, unknown> } | null;
  const included = s?.files?.[assetType.toLowerCase()] === true;
  const value = s?.assets?.[assetType];
  return { included, key: included && typeof value === "string" ? value : null };
}
