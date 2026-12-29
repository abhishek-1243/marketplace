import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { purchasedAsset } from "@/lib/purchase-snapshot";
import { AssetType } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createPresignedDownload } from "@/lib/storage";
import { requestMetadata } from "@/lib/request";

export async function GET(req: NextRequest, context: { params: Promise<{ orderId: string; assetType: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { orderId, assetType: rawType } = await context.params;
  const assetType = rawType.toUpperCase() as AssetType;
  if (!["MP3", "WAV", "STEMS", "PACK"].includes(assetType)) {
    return NextResponse.json({ error: "Invalid asset type" }, { status: 400 });
  }
  const order = await prisma.order.findFirst({
    where: { id: orderId, artistId: session.user.id, status: "PAID", entitlement: { active: true } },
    include: { item: { include: { beatLicensePlan: true, listing: { include: { assets: true } } } } },
  });
  if (!order?.item) return NextResponse.json({ error: "Purchase not found" }, { status: 404 });
  const snapshot = purchasedAsset(order.item.licenseSnapshot, assetType);
  const legacy = order.settlementMode === "LEGACY_SPLIT";
  const plan = order.item.beatLicensePlan;
  const legacyIncluded = plan && (assetType === "MP3" ? plan.includesMp3 : assetType === "WAV" ? plan.includesWav : assetType === "STEMS" && plan.includesStems);
  if (!(snapshot.included || legacy && legacyIncluded)) return NextResponse.json({ error: "File not included in the purchased licence" }, { status: 403 });
  const objectKey = snapshot.key ?? (legacy ? order.item.listing.assets.find(a => a.type === assetType)?.objectKey : null);
  if (!objectKey) return NextResponse.json({ error: "Purchased asset unavailable; contact support" }, { status: 404 });
  const meta = requestMetadata(req);
  await prisma.download.create({
    data: { fileType: assetType, orderId: order.id, userId: session.user.id, ip: meta.ip, userAgent: meta.userAgent },
  });
  const extension = ["STEMS", "PACK"].includes(assetType) ? "zip" : assetType.toLowerCase();
  return NextResponse.redirect(
    await createPresignedDownload(objectKey, `${order.item.listing.slug}-${assetType.toLowerCase()}.${extension}`),
    307,
  );
}
