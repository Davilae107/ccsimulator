// Voice settings kept in the browser (v1.2.0). Works with useSyncExternalStore.
// If localStorage is blocked (some private modes), the value lasts until the page closes.

export const VOICE_PREFERENCES = {
  /** "off" when the agent muted the customer's voice. */
  customerVoice: "ccsim.voice.customer",
  /** "seen" once the agent read the note about how voice input works. */
  notice: "ccsim.voice.notice",
} as const;

const memory = new Map<string, string>();
const listeners = new Set<() => void>();

export function readPreference(key: string): string | null {
  if (memory.has(key)) return memory.get(key) ?? null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writePreference(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
  for (const listener of listeners) listener();
}

export function subscribeToPreferences(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
