"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import Brand from "@/components/layout/Brand";
import GoogleSignInButton from "@/components/auth/GoogleSignInButton";
import { withNext } from "@/lib/return-path";
import { useSignIn } from "@/store/sign-in";
import styles from "./sign-in.module.css";

/**
 * Sign-in sheet in the style of Apple Music: a modal over the current page instead of a separate route.
 * The native <dialog> traps focus, closes on Escape and returns focus to the opener.
 */
export default function SignInDialog() {
  const { open, next, hide } = useSignIn();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return <dialog ref={ref} className={styles.dialog} aria-labelledby="sign-in-title" onClose={hide} onClick={(event) => { if (event.target === event.currentTarget) hide(); }}>
    <div className={styles.panel}>
      <button type="button" className={styles.close} onClick={hide} aria-label="Close"><X size={18} aria-hidden="true" /></button>
      <span className={styles.brand}><Brand /></span>
      <h2 id="sign-in-title" className={styles.title}>Sign in or create an account</h2>
      <p className={styles.text}>Use your Google account to save sounds, follow producers and sell on Soundfuel.</p>
      <GoogleSignInButton callbackUrl={withNext("/onboarding", next)} />
      <p className={styles.hint}>Selling your sound? Choose <strong>Producer</strong> after you sign in to apply.</p>
      <p className={styles.legal}>By continuing, you agree to our <Link href="/terms" onClick={hide}>Terms</Link> and <Link href="/privacy" onClick={hide}>Privacy Policy</Link>.</p>
    </div>
  </dialog>;
}
