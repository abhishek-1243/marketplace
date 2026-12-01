import { create } from "zustand";

interface SavedSoundsState {
  userId: string | null;
  loaded: boolean;
  ids: Record<string, boolean>;
  busy: Record<string, boolean>;
  load: (userId: string) => Promise<void>;
  toggle: (userId: string, listingId: string) => Promise<void>;
}

export function createSavedSoundsStore(request: typeof fetch = (...args) => fetch(...args)) {
  let pending: { userId: string; promise: Promise<void> } | undefined;
  return create<SavedSoundsState>((set, get) => ({
    userId: null, loaded: false, ids: {}, busy: {},
    load: async (userId) => {
      if (get().userId === userId && get().loaded) return;
      if (pending?.userId === userId) return pending.promise;
      set({ userId, loaded: false, ids: {}, busy: {} });
      const promise = (async () => {
        const response = await request("/api/favorites", { cache: "no-store" });
        const result = await response.json();
        if (!response.ok || !Array.isArray(result.listingIds)) throw new Error("Could not load saved sounds. Try again.");
        if (get().userId === userId) set({ ids: Object.fromEntries(result.listingIds.map((id: string) => [id, true])), loaded: true });
      })();
      pending = { userId, promise };
      try { await promise; } finally { if (pending?.promise === promise) pending = undefined; }
    },
    toggle: async (userId, listingId) => {
      await get().load(userId);
      if (get().userId !== userId || get().busy[listingId]) return;
      const previous = Boolean(get().ids[listingId]);
      set((state) => ({ ids: { ...state.ids, [listingId]: !previous }, busy: { ...state.busy, [listingId]: true } }));
      try {
        const response = await request("/api/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ listingId, saved: !previous }) });
        const result = await response.json();
        if (!response.ok || typeof result.favorited !== "boolean") throw new Error(result.error || "Could not save sound. Try again.");
        if (get().userId === userId) set((state) => ({ ids: { ...state.ids, [listingId]: result.favorited } }));
      } catch (error) {
        if (get().userId === userId) set((state) => ({ ids: { ...state.ids, [listingId]: previous } }));
        throw error;
      } finally {
        if (get().userId === userId) set((state) => ({ busy: { ...state.busy, [listingId]: false } }));
      }
    },
  }));
}

export const useSavedSounds = createSavedSoundsStore();
