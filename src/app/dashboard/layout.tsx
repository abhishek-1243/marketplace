import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import StudioRail from "./StudioRail";
import styles from "./studio.module.css";

// Every studio page (overview, upload, settings) shares one rail, so producers always know where they are and where
// they can go. Other accounts (artists editing their profile in settings) get the page on its own.
export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "PRODUCER") return children;
  const producer = await prisma.user.findUnique({ where: { id: session.user.id }, select: { username: true, producerStatus: true } });
  if (!producer) return children;
  return <div className={styles.studio}>
    <StudioRail username={producer.username} approved={producer.producerStatus === "APPROVED"} />
    <div className={styles.studioMain}>{children}</div>
  </div>;
}
