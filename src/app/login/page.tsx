"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Brand from "@/components/layout/Brand";
import GoogleSignInButton from "@/components/auth/GoogleSignInButton";
import { withNext } from "@/lib/return-path";

export default function LoginPage() {
  const [next, setNext] = useState<string | null>(null);
  useEffect(() => setNext(new URLSearchParams(window.location.search).get("next")), []);

  return (
    <div className="auth-shell">
      <section className="auth-card auth-card-cream">
        <Link href="/" className="flex items-center justify-center gap-2.5">
          <Brand />
        </Link>
        <h1 className="mt-8 text-center text-3xl font-semibold tracking-tight">Welcome back</h1>
        <p className="mt-2 text-center text-sm text-muted">Sign in securely with your Google account.</p>
        <GoogleSignInButton callbackUrl={withNext("/onboarding", next)} />
        <p className="mt-5 text-center text-sm text-secondary">New here? <Link href={withNext("/register", next)} className="text-accent-300">Create an account</Link></p>
        <p className="mt-6 text-center text-xs leading-5 text-muted">
          By continuing, you agree to our <Link href="/terms" className="text-secondary hover:text-accent-300">Terms</Link> and <Link href="/privacy" className="text-secondary hover:text-accent-300">Privacy Policy</Link>.
        </p>
      </section>
    </div>
  );
}
