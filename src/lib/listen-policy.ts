export const LISTEN_SECONDS = 30;

/** A listen counts after 30 seconds of actual playback, or half of a shorter preview (at least 5 seconds). */
export function qualifiesAsListen(listenedSeconds: number, durationSeconds: number) {
  const needed = durationSeconds > 0 ? Math.max(5, Math.min(LISTEN_SECONDS, durationSeconds / 2)) : LISTEN_SECONDS;
  return listenedSeconds >= needed;
}

/** Adds the playback since the last time update, ignoring seeks (jumps forward or back) so only real listening counts. */
export function addListened(listened: number, previousTime: number, currentTime: number) {
  const delta = currentTime - previousTime;
  return delta > 0 && delta < 1.5 ? listened + delta : listened;
}
