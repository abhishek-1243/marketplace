import { create } from "zustand";

interface SignInState {
  open: boolean;
  next: string | null;
  show: (next?: string | null) => void;
  hide: () => void;
}

/** Opens the sign-in dialog from anywhere; `next` is where to return after Google sign-in. */
export const useSignIn = create<SignInState>((set) => ({
  open: false,
  next: null,
  show: (next = null) => set({ open: true, next }),
  hide: () => set({ open: false }),
}));

export const currentPath = () => (typeof window === "undefined" ? null : `${window.location.pathname}${window.location.search}`);
