import Link from "next/link";
import { ArrowLeft, Headphones } from "lucide-react";
import AcceptanceForm from "./AcceptanceForm";
import FlowSteps from "@/components/account/FlowSteps";
import styles from "@/components/account/account-flow.module.css";

export default function AccountTermsView({ returnTo }: { returnTo: string }) {
  return <div className={styles.page + " " + styles.compact}>
    <Link href="/beats" className={styles.back}><ArrowLeft size={14} />Back to the music</Link>
    <div className={styles.layout + " mt-10 sm:mt-16"}>
      <div className={styles.sidebar}>
        <p className={styles.eyebrow}><Headphones size={13} />Before you continue</p>
        <h1 className={styles.title}>A quick check.<br />Then back to music.</h1>
        <p className={styles.description}>We’ve updated our account terms. Review the current documents and carry on with your purchase.</p>
        <FlowSteps steps={[{ title: "Account terms", description: "Review and accept the current Terms and Privacy Policy." }, { title: "Your licence", description: "Read the agreement for the sound you choose." }, { title: "Make it yours", description: "Pay securely, then find your files in your library." }]} />
      </div>
      <AcceptanceForm returnTo={returnTo} />
    </div>
  </div>;
}
