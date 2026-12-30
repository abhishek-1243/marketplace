import Link from "next/link";
import { ArrowLeft, Headphones } from "lucide-react";
import AcceptanceForm from "./AcceptanceForm";
import styles from "@/components/account/account-flow.module.css";

export default function AccountTermsView({ returnTo }: { returnTo: string }) {
  return <div className={styles.page + " " + styles.compact}>
    <Link href="/beats" className={styles.back}><ArrowLeft size={14} />Back to the music</Link>
    <div className={styles.layout + " mt-10 sm:mt-16"}>
      <div className={styles.sidebar}>
        <p className={styles.eyebrow}><Headphones size={13} />Before you continue</p>
        <h1 className={styles.title}>A quick check.<br />Then back to music.</h1>
        <p className={styles.description}>We’ve updated our terms. Accept them to continue your purchase.</p>
      </div>
      <AcceptanceForm returnTo={returnTo} />
    </div>
  </div>;
}
