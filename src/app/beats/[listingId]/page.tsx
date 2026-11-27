import ListingDetail, { listingMetadata } from "@/components/beats/ListingDetail";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ listingId: string }> }) {
  return listingMetadata((await params).listingId, "BEAT");
}
export default async function ProductPage({ params }: { params: Promise<{ listingId: string }> }) {
  const { listingId } = await params;
  return <ListingDetail listingId={listingId} kind="BEAT" />;
}
