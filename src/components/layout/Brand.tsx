const MARK_PATH = "M71 148V108A11 11 0 0 0 49 108V148A11 11 0 0 0 71 148ZM109 176V80A11 11 0 0 0 87 80V176A11 11 0 0 0 109 176ZM185 160V112A11 11 0 0 0 163 112V160A11 11 0 0 0 185 160ZM125 196V104C125 84 134 70 140 56C144 46 144 36 139 26C156 38 164 56 161 76C159 88 147 94 147 108V196A11 11 0 0 1 125 196Z";

/** The master artwork (/images/soundfuel-mark.svg) drawn inline, so it takes the Soundfuel orange (or any currentColor). */
export function LogoMark({ className = "h-[1.625rem] w-5" }: { className?: string }) {
  return <svg className={`shrink-0 text-accent-500 ${className}`} viewBox="49 26 136 181" aria-hidden="true" focusable="false"><path fill="currentColor" d={MARK_PATH} /></svg>;
}

export default function Brand({ hideWordmarkOnPhones = false }: { hideWordmarkOnPhones?: boolean }) {
  return <span className="brand-lockup flex items-center gap-1.5 leading-none"><LogoMark /><span className={`brand-wordmark text-[1.4375rem] font-bold leading-none tracking-[-0.05em] text-foreground ${hideWordmarkOnPhones ? "hidden min-[480px]:block" : "block"}`}>soundfuel</span></span>;
}
