import Link from "next/link";
import { Check } from "lucide-react";
import styles from "./studio.module.css";

export type HeroStep = { label: string; done: boolean };
export type HeroProps = { art: string; eyebrow?: string; title: string; text: string; steps?: HeroStep[]; cta: { href: string; label: string } };

/** The one thing to do next, on a light card so it is the most obvious element on the page. */
export default function StudioHero({ art, eyebrow, title, text, steps, cta }: HeroProps) {
  const current = steps?.findIndex((step) => !step.done) ?? -1;
  return <section className={styles.hero} aria-labelledby="studio-next-step">
    <img src={art} alt="" className={styles.heroArt} width={160} height={160} />
    <div className={styles.heroBody}>
      {eyebrow && <p className={styles.heroEyebrow}>{eyebrow}</p>}
      <h2 id="studio-next-step" className={styles.heroTitle}>{title}</h2>
      <p className={styles.heroText}>{text}</p>
      {steps && <ol className={styles.steps}>
        {steps.map((step, index) => <li key={step.label} className={styles.step} data-state={step.done ? "done" : index === current ? "current" : "todo"} aria-current={index === current ? "step" : undefined}>
          <span className={styles.stepDot}>{step.done && <Check size={13} strokeWidth={3} aria-hidden="true" />}</span>
          <span className={styles.stepLabel}>{step.label}<span className="sr-only">{step.done ? ", done" : index === current ? ", next" : ""}</span></span>
        </li>)}
      </ol>}
    </div>
    <Link href={cta.href} className={styles.heroCta}>{cta.label}</Link>
  </section>;
}
