"use client";

import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { EDIT_FIELDS, type EditField, type EditValues } from "@/lib/studio";
import styles from "./studio.module.css";

/** Editing state lives in the dashboard, so the inspector and the sheet always show the same unsaved values. */
export type EditState = {
  id: string; title: string; initial: EditValues; values: EditValues;
  touched: Partial<Record<EditField, true>>; submitted: boolean;
  status: "idle" | "saving" | "error"; error?: string; serverFields?: Partial<Record<EditField, string>>;
};

const FIELDS: Record<EditField, { label: string; hint?: string; multiline?: boolean; maxLength: number }> = {
  title: { label: "Title", maxLength: 120 },
  description: { label: "Description", hint: "Optional", multiline: true, maxLength: 2000 },
  region: { label: "Regional influence", hint: "Optional", maxLength: 80 },
  instruments: { label: "Instruments and textures", maxLength: 160 },
  tags: { label: "Tags", hint: "Separated by commas", maxLength: 400 },
};

export default function EditListingForm({ edit, errors, dirty, onChange, onBlur, onSave, onCancel }: {
  edit: EditState; errors: Partial<Record<EditField, string>>; dirty: boolean;
  onChange: (field: EditField, value: string) => void; onBlur: (field: EditField) => void; onSave: () => void; onCancel: () => void;
}) {
  const saving = edit.status === "saving";
  // Inline validation once a field has been left (or after a save attempt); server messages show until the field changes.
  const message = (field: EditField) => edit.serverFields?.[field] ?? (edit.submitted || edit.touched[field] ? errors[field] : undefined);
  const invalid = EDIT_FIELDS.filter((field) => message(field));
  return <form className={styles.editForm} noValidate aria-labelledby="studio-edit-title" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
    <h3 id="studio-edit-title" className={styles.editTitle}>Edit listing info</h3>
    <p className={styles.editScope}>Change the title, description, regional influence, instruments and tags. Artwork, BPM, key, prices and audio are fixed once published.</p>
    <Link href="/contact" className={styles.inlineLink}>Request other changes</Link>

    {edit.status === "error" ? <div role="alert" className={styles.alertError}>
      <CircleAlert size={18} aria-hidden="true" />
      <div><p className={styles.alertTitle}>{edit.error}</p><p>{invalid.length ? "Check the highlighted fields. Your changes are still here." : "Your changes are still here."}</p></div>
      <button type="submit" className={styles.alertAction}>Try again</button>
    </div> : edit.submitted && invalid.length > 0 && <div role="alert" className={styles.alertError}>
      <CircleAlert size={18} aria-hidden="true" />
      <p className={styles.alertTitle}>Fix {invalid.length === 1 ? "1 field" : `${invalid.length} fields`} to save.</p>
    </div>}

    {EDIT_FIELDS.map((field) => {
      const { label, hint, multiline, maxLength } = FIELDS[field];
      const error = message(field);
      const props = {
        id: `edit-${field}`, className: "soundfuel-input", value: edit.values[field], maxLength, disabled: saving,
        "aria-invalid": error ? true : undefined, "aria-describedby": error ? `edit-${field}-error` : undefined,
        onBlur: () => onBlur(field),
      };
      return <div key={field} className={styles.field}>
        <label htmlFor={`edit-${field}`}>{label}{hint && <span>{hint}</span>}</label>
        {multiline ? <textarea {...props} rows={4} onChange={(event) => onChange(field, event.target.value)} /> : <input {...props} onChange={(event) => onChange(field, event.target.value)} />}
        {error && <p id={`edit-${field}-error`} className={styles.fieldError}><CircleAlert size={14} aria-hidden="true" />{error}</p>}
      </div>;
    })}

    <div className={styles.formActions}>
      <button type="submit" className="soundfuel-button" disabled={saving || !dirty} aria-busy={saving}>{saving ? "Saving…" : "Save changes"}</button>
      <button type="button" className="soundfuel-button-secondary" disabled={saving} onClick={onCancel}>Cancel</button>
      {dirty && !saving && <span className={styles.dirtyNote}>Unsaved changes</span>}
    </div>
  </form>;
}
