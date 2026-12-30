"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown, ChevronRight, Heart, LayoutGrid, LogIn, LogOut, Menu, Music2, Package, Search, Shield, Sparkles, TrendingUp, Upload, UserRound, X } from "lucide-react";
import { GENRES } from "@/lib/catalog-policy";
import { clearUploadDraft } from "@/lib/upload-draft";
import { currentPath, useSignIn } from "@/store/sign-in";
import Brand from "./Brand";
import styles from "./chrome.module.css";
import { avatarSeed, generatedAvatar } from "@/lib/user-avatar";
// The header avatar's idle motion is pure CSS from blobatar; nothing animates without this stylesheet.
// `blobatar/react` is the same component as `@blobatar/react` (it re-exports it); kept until blobatar v3, and we pin 2.7.0.
import { Blobatar } from "blobatar/react";
import "blobatar/motion.css";

// Sorted links jump to the "All beats/packs" list (#all-results) with that sort applied; #featured is the Selects rail.
const mostPlayed = (base: string) => ({ label: "Most played", href: `${base}?sort=popular#all-results`, Icon: TrendingUp });
const menus = [
  { id: "beats", label: "Beats", href: "/beats", browse: [mostPlayed("/beats"), { label: "Featured beats", href: "/beats#featured", Icon: Sparkles }], genres: GENRES.slice(0, 7).map((genre) => [genre, `/beats?genre=${encodeURIComponent(genre)}`]) },
  { id: "packs", label: "Sound packs", href: "/sound-packs", browse: [mostPlayed("/sound-packs"), { label: "Newest", href: "/sound-packs?sort=newest#all-results", Icon: Sparkles }], genres: [] },
];

// A draft can hold private rights evidence; do not leave it in the tab for the next person to sign in.
const signOutAndForget = () => { clearUploadDraft(); void signOut(); };

const supportsPopover = () => typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover");

/**
 * The header button always shows the account's generated avatar, animated (idle breathe, bob, blink and glance; still
 * under reduced motion). The account drawer (desktop menu and phone menu) shows the profile photo when there is one,
 * otherwise the same avatar as a static image. Decorative: the name is always shown beside it.
 */
function Avatar({ seed, photo, size, animated = false }: { seed: string; photo?: string | null; size: "small" | "large"; animated?: boolean }) {
  const className = `${styles.avatar} ${size === "large" ? styles.avatarLarge : ""}`;
  if (animated) return <span className={className}><Blobatar name={seed} background="square" animate="always" /></span>;
  return <img src={photo || generatedAvatar(seed)} alt="" className={className} width={40} height={40} referrerPolicy="no-referrer" />;
}

/**
 * Header menus are native popovers (popover="auto" + popovertarget): the browser handles light dismiss, Escape and
 * returning focus to the trigger. Script only mirrors the open state for aria-expanded and the menu icon, closes menus
 * after client-side navigation, and covers browsers without popover or anchor-positioning support.
 */
export default function Navbar() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const headerRef = useRef<HTMLElement>(null);
  const showSignIn = useSignIn((state) => state.show);
  const user = session?.user;
  const name = user?.displayName || user?.name || user?.username || "Account";
  const avatar = avatarSeed({ username: user?.username, id: user?.id });
  const photo = user?.profileImage || user?.image;
  const producer = user?.role === "PRODUCER";
  const storefront = producer && user?.producerStatus === "APPROVED" && user.username ? `/${user.username}` : null;

  function closeMenus() {
    headerRef.current?.querySelectorAll<HTMLElement>("[popover]").forEach((menu) => {
      menu.classList.remove(styles.fallbackOpen);
      try { menu.hidePopover?.(); } catch { /* already closed */ }
    });
    setOpen(null);
  }
  useEffect(closeMenus, [pathname]);
  // Choosing a link closes its menu at once, without waiting for the navigation to finish.
  const closeOnLink = (event: React.MouseEvent) => { if ((event.target as HTMLElement).closest("a")) closeMenus(); };

  // Mirrors the native open/closed state; also places dropdowns where CSS anchor positioning is unavailable.
  function onToggle(id: string) {
    return (event: React.ToggleEvent<HTMLElement>) => {
      const opening = event.newState === "open";
      setOpen((current) => (opening ? id : current === id ? null : current));
      const menu = event.currentTarget, trigger = menu.previousElementSibling as HTMLElement | null;
      if (opening && trigger && id !== "mobile" && !CSS.supports("position-area", "block-end")) {
        // The account menu hangs from the right edge of its trigger; the browse menus from the left.
        const rect = trigger.getBoundingClientRect();
        const left = id === "account" ? rect.right - menu.offsetWidth : Math.min(rect.left, innerWidth - menu.offsetWidth - 16);
        menu.style.setProperty("--menu-left", `${Math.max(16, left)}px`);
      }
    };
  }
  // Browsers without the Popover API: toggle a class instead (no light dismiss, but the menu still works).
  function fallbackToggle(id: string) {
    return (event: React.MouseEvent) => {
      if (supportsPopover()) return;
      event.preventDefault();
      const menu = document.getElementById(`menu-${id}`);
      const opening = !menu?.classList.contains(styles.fallbackOpen);
      closeMenus();
      if (opening) { menu?.classList.add(styles.fallbackOpen); setOpen(id); }
    };
  }

  function search(event: React.FormEvent) {
    event.preventDefault();
    const base = pathname.startsWith("/sound-packs") ? "/sound-packs" : "/beats";
    router.push(query.trim() ? `${base}?q=${encodeURIComponent(query.trim())}` : base);
    closeMenus();
  }

  // One list of account destinations, used by the desktop drawer and the phone menu.
  const accountLinks = user ? [
    ...(producer ? [{ href: "/dashboard", label: "Creator studio", Icon: LayoutGrid }] : []),
    ...(producer && user.producerStatus === "APPROVED" ? [{ href: "/dashboard/upload", label: "Upload", Icon: Upload }] : []),
    ...(user.role === "ADMIN" ? [{ href: "/admin", label: "Admin", Icon: Shield }] : []),
    { href: "/library", label: "Saved sounds", Icon: Heart },
    { href: "/dashboard/settings", label: "Profile settings", Icon: UserRound },
    ...(user.role === "ARTIST" ? [{ href: "/apply", label: "Sell your sound", Icon: Upload }] : []),
  ] : [];
  const accountCard = user && <div className={styles.accountCard}>
    <Avatar seed={avatar} photo={photo} size="large" />
    <div className="min-w-0"><p className={styles.accountCardName}>{name}</p>{user.username && <p className={styles.accountCardMeta}>@{user.username}</p>}</div>
  </div>;
  const accountItems = <>
    {accountLinks.map(({ href, label, Icon }) => <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}><span className={styles.menuItem}><Icon size={16} aria-hidden="true" />{label}</span></Link>)}
    <hr />
    <button type="button" onClick={() => { closeMenus(); signOutAndForget(); }}><span className={styles.menuItem}><LogOut size={16} aria-hidden="true" />Sign out</span></button>
  </>;

  return <header ref={headerRef} data-authenticated={!!session} className={styles.header}>
    <div className={styles.row}>
      <Link href="/" aria-label="Soundfuel home" className={styles.brand}><Brand hideWordmarkOnPhones /></Link>
      <nav className={styles.nav} aria-label="Browse">
        {menus.map((entry) => <div key={entry.id} className={styles.navItem}>
          <button type="button" className={styles.navLink} popoverTarget={`menu-${entry.id}`} aria-expanded={open === entry.id} aria-controls={`menu-${entry.id}`} aria-current={pathname.startsWith(entry.href) ? "page" : undefined} onClick={fallbackToggle(entry.id)}>{entry.label}<ChevronDown size={14} aria-hidden="true" /></button>
          <div id={`menu-${entry.id}`} popover="auto" className={styles.popover} onToggle={onToggle(entry.id)} onClick={closeOnLink}>
            <Link href={entry.href} className={styles.menuLead}>All {entry.label.toLowerCase()}<ChevronRight size={16} aria-hidden="true" /></Link>
            <hr />
            <div role="group" aria-labelledby={`menu-${entry.id}-browse`}>
              <p id={`menu-${entry.id}-browse`} className={styles.menuLabel}>Browse</p>
              {entry.browse.map(({ label, href, Icon }) => <Link key={href} href={href}><span className={styles.menuItem}><Icon size={16} aria-hidden="true" />{label}</span></Link>)}
            </div>
            {entry.genres.length > 0 && <>
              <hr />
              <div role="group" aria-labelledby={`menu-${entry.id}-genres`}>
                <p id={`menu-${entry.id}-genres`} className={styles.menuLabel}>Genres</p>
                {entry.genres.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}
              </div>
            </>}
          </div>
        </div>)}
      </nav>
      <form role="search" className={styles.search} onSubmit={search}>
        <label style={{ display: "contents" }}><span className="sr-only">Search the catalog</span><input className={styles.searchInput} type="search" placeholder="Search sounds" value={query} onChange={(event) => setQuery(event.target.value)} maxLength={80} /></label>
        <button type="submit" className={styles.searchGo} aria-label="Search"><Search size={16} aria-hidden="true" /></button>
      </form>
      <div className={styles.account}>
        {status === "loading" ? <span className="h-10 w-40 rounded-full bg-raised" aria-label="Loading account" /> : user ? <>
          {storefront && <a href={storefront} target="_blank" rel="noopener noreferrer" className={styles.storefrontLink}>View storefront<ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>}
          <div className={styles.navItem}>
            <button type="button" className={styles.accountButton} popoverTarget="menu-account" aria-expanded={open === "account"} aria-controls="menu-account" aria-label={`Account: ${name}`} onClick={fallbackToggle("account")}>
              <Avatar seed={avatar} size="small" animated /><span className={styles.accountName}>{name}</span><ChevronDown size={14} aria-hidden="true" />
            </button>
            <div id="menu-account" popover="auto" className={`${styles.popover} ${styles.accountMenu}`} onToggle={onToggle("account")} onClick={closeOnLink}>
              {accountCard}
              <hr />
              {accountItems}
            </div>
          </div>
        </> : <>
          <button type="button" className={styles.navLink} aria-haspopup="dialog" onClick={() => showSignIn(currentPath())}>Sign in</button>
          <Link href="/apply" className={`soundfuel-button ${styles.cta}`}>Sell your sound</Link>
        </>}
      </div>
      {/* Phones: one menu for everything (Beats, Sound packs and the account), so the trigger is the menu icon, not the avatar. */}
      <button type="button" className={styles.menuButton} popoverTarget="menu-mobile" onClick={fallbackToggle("mobile")} aria-label={open === "mobile" ? "Close menu" : "Open menu"} aria-expanded={open === "mobile"} aria-controls="menu-mobile">
        {open === "mobile" ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
      </button>
      <nav id="menu-mobile" popover="auto" aria-label="Menu" className={`${styles.popover} ${styles.mobileMenu}`} onToggle={onToggle("mobile")} onClick={closeOnLink}>
        {accountCard && <>{accountCard}{storefront && <a href={storefront} target="_blank" rel="noopener noreferrer"><span className={styles.menuItem}><ArrowUpRight size={18} aria-hidden="true" />View storefront<span className="sr-only"> (opens in a new tab)</span></span></a>}<hr /></>}
        <Link href="/beats"><span className={styles.menuItem}><Music2 size={18} aria-hidden="true" />Beats</span><ChevronRight size={16} aria-hidden="true" /></Link>
        <Link href="/sound-packs"><span className={styles.menuItem}><Package size={18} aria-hidden="true" />Sound packs</span><ChevronRight size={16} aria-hidden="true" /></Link>
        <hr />
        {user ? accountItems : <>
          <button type="button" aria-haspopup="dialog" onClick={() => { closeMenus(); showSignIn(currentPath()); }}><span className={styles.menuItem}><LogIn size={18} aria-hidden="true" />Sign in</span></button>
          <Link href="/apply"><span className={styles.menuItem}><Upload size={18} aria-hidden="true" />Sell your sound</span></Link>
        </>}
      </nav>
    </div>
  </header>;
}
