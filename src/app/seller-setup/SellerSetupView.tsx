import Link from "next/link";
import { ArrowLeft, ArrowUpRight, BadgeCheck, Clock3, Headphones, LockKeyhole } from "lucide-react";
import AcceptanceForm, { type SellerFormProps } from "./AcceptanceForm";
import FlowSteps from "@/components/account/FlowSteps";
import styles from "@/components/account/account-flow.module.css";
import { PAYOUT_SCHEDULE } from "@/lib/commerce-policy";

export default function SellerSetupView({ verified = false, ...form }: SellerFormProps & { verified?: boolean }) {
  return <div className={styles.page}>
    <Link href="/dashboard" className={styles.back}><ArrowLeft size={14} />Creator studio</Link>
    <header className={styles.header}>
      <div><p className={styles.eyebrow}><Headphones size={13} />For the creators</p><h1 className={styles.title}>Your sound. Ready to sell.</h1><p className={styles.description}>A few details to make it official. Set up once, then get back to creating.</p></div>
      <span className={styles.status}>{verified ? <BadgeCheck size={14} /> : <Clock3 size={14} />}{verified ? "Payout details verified" : "Verification required to sell"}</span>
    </header>
    <div className={styles.layout}>
      <aside className={styles.sidebar} aria-label="Seller setup overview">
        <p className={styles.sidebarLabel}>A clear path to your first sale</p>
        <FlowSteps current={verified ? 2 : 0} steps={[{ title: "Your details", description: "Private contact details and producer agreements." }, { title: "A quick review", description: "Arrange identity and payout verification with Soundfuel." }, { title: "Ready to sell", description: "Verified listings can accept purchases." }]} />
        <div className={styles.sidebarNote}><LockKeyhole size={20} /><strong>Your details stay backstage.</strong><p>Your address and phone are not published. Never enter PAN, bank numbers or identity documents in this form.</p><Link href="/contact">Questions? Talk to Soundfuel<ArrowUpRight size={12} /></Link></div>
        <div className={styles.sidebarNote}><strong>You create. You keep the bigger share.</strong><p>Soundfuel retains 15%, rounded to the nearest rupee. You receive the remainder, less applicable deductions.</p><p>{PAYOUT_SCHEDULE}.</p><Link href="/legal/fees-and-payouts" target="_blank" rel="noopener noreferrer">How payouts work<ArrowUpRight size={12} /></Link></div>
      </aside>
      <AcceptanceForm {...form} />
    </div>
  </div>;
}
