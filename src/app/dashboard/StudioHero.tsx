import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { LogoMark } from "@/components/layout/Brand";
import styles from "./studio.module.css";

export type HeroStep = { label: string; done: boolean };
export type HeroProps = { headline: string; title: string; text: string; steps?: HeroStep[]; cta: { href: string; label: string } };

/**
 * "Orange signature" call to action: the one next step, in the brand colour so it is the most obvious thing on the page.
 * Headline for emotion, release name for context, one line saying what to do, progress, and a single button.
 */
export default function StudioHero({ headline, title, text, steps, cta }: HeroProps) {
  const current = steps?.findIndex((step) => !step.done) ?? -1;
  return <section className={styles.hero} aria-labelledby="studio-next-step">
    <span className={styles.heroMark} aria-hidden="true"><LogoMark className="" /></span>
    <div className={styles.heroBody}>
      <p className={styles.heroBrand}><LogoMark className="h-[1.375rem] w-[1.0625rem]" />soundfuel</p>
      <h2 id="studio-next-step" className={styles.heroHeadline}>{headline}</h2>
      <p className={styles.heroTitle}>{title}</p>
      <p className={styles.heroText}>{text}</p>
      {steps && <ol className={styles.steps}>
        {steps.map((step, index) => <li key={step.label} className={styles.step} data-state={step.done ? "done" : index === current ? "current" : "todo"} aria-current={index === current ? "step" : undefined}>
          <span className={styles.stepDot}>{step.done && <Check size={12} strokeWidth={3.25} aria-hidden="true" />}</span>
          <span className={styles.stepLabel}>{step.label}<span className="sr-only">{step.done ? ", done" : index === current ? ", next" : ""}</span></span>
        </li>)}
      </ol>}
    </div>
    <Link href={cta.href} className={styles.heroCta}>{cta.label}<ArrowRight size={18} strokeWidth={2.25} aria-hidden="true" /></Link>
  </section>;
}
