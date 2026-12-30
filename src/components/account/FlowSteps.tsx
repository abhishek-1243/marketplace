import { Check } from "lucide-react";
import styles from "./account-flow.module.css";

export type FlowStep = { title: string; description: string; done?: boolean };

export default function FlowSteps({ steps, current = 0 }: { steps: FlowStep[]; current?: number }) {
  return <ol className={styles.steps} aria-label="Your next steps">
    {steps.map((step, index) => <li key={step.title} className={styles.step} data-current={index === current} aria-current={index === current ? "step" : undefined}>
      <span className={styles.stepNumber} aria-hidden="true">{step.done ? <Check size={13} /> : String(index + 1).padStart(2, "0")}</span>
      <div><strong>{step.title}</strong><p>{step.description}</p></div>
    </li>)}
  </ol>;
}
