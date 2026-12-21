"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  browserSpeechPlayer,
  currentCustomerVoiceName,
  isAndroid,
  speechRecognitionAvailable,
  speechSynthesisAvailable,
  subscribeToVoices,
} from "@/lib/voice/browser";
import { CustomerVoice } from "@/lib/voice/customer-voice";
import { readPreference, subscribeToPreferences, writePreference } from "@/lib/voice/preferences";
import { getRecognitionConstructor, PushToTalk, type ListenResult } from "@/lib/voice/push-to-talk";

// React side of the voice layer (v1.2.0). Browser capabilities are read with
// useSyncExternalStore: false on the server and during hydration, the real value after.

const subscribeToNothing = () => () => {};
const alwaysFalse = () => false;
const alwaysTrue = () => true;
const alwaysNull = () => null;

/** false while rendering on the server and hydrating, true afterwards. */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribeToNothing, alwaysTrue, alwaysFalse);
}

export function usePreference(key: string, fallback: string): [string, (value: string) => void] {
  const value = useSyncExternalStore(
    subscribeToPreferences,
    () => readPreference(key) ?? fallback,
    () => fallback,
  );
  const set = useCallback((next: string) => writePreference(key, next), [key]);
  return [value, set];
}

/** Reads the customer's replies aloud while they stream in. */
export function useCustomerVoice({ enabled, rate }: { enabled: boolean; rate: number }) {
  const supported = useSyncExternalStore(subscribeToNothing, speechSynthesisAvailable, alwaysFalse);
  const voiceName = useSyncExternalStore(subscribeToVoices, currentCustomerVoiceName, alwaysNull);
  const [speaking, setSpeaking] = useState(false);
  const voiceRef = useRef<CustomerVoice | null>(null);
  // Read by the reply that is streaming, which started before a later mute.
  const enabledRef = useRef(enabled);

  useEffect(() => {
    enabledRef.current = enabled;
    if (!enabled) voiceRef.current?.cancel();
  }, [enabled]);

  useEffect(() => {
    const holder = voiceRef;
    return () => {
      holder.current?.dispose();
      holder.current = null;
    };
  }, []);

  const voice = useCallback((): CustomerVoice | null => {
    if (!enabledRef.current) return null;
    if (!voiceRef.current) {
      const player = browserSpeechPlayer();
      if (player) voiceRef.current = new CustomerVoice({ player, rate, onSpeakingChange: setSpeaking });
    }
    return voiceRef.current;
  }, [rate]);

  return {
    supported,
    voiceName,
    speaking: enabled && speaking,
    /** A new customer reply starts (also stops the previous one). */
    begin: () => voice()?.begin(),
    update: (text: string) => voice()?.update(text),
    finish: (text: string) => voice()?.finish(text),
    cancel: () => voiceRef.current?.cancel(),
  };
}

export type MicState = "idle" | "listening" | "stopping";

/** Tap to talk, tap again to send. listen() resolves when the turn ends. */
export function usePushToTalk() {
  const supported = useSyncExternalStore(subscribeToNothing, speechRecognitionAvailable, alwaysFalse);
  const [state, setState] = useState<MicState>("idle");
  const [liveText, setLiveText] = useState("");
  const sessionRef = useRef<PushToTalk | null>(null);

  useEffect(() => {
    const holder = sessionRef;
    return () => holder.current?.abort();
  }, []);

  const listen = useCallback(async (): Promise<ListenResult> => {
    const Recognition = getRecognitionConstructor(window);
    if (!Recognition) return { status: "error", error: "unsupported", text: "" };
    sessionRef.current?.abort();
    const session = new PushToTalk({ Recognition, continuous: !isAndroid(), onText: setLiveText });
    sessionRef.current = session;
    setLiveText("");
    setState("listening");
    try {
      return await session.listen();
    } finally {
      if (sessionRef.current === session) sessionRef.current = null;
      setState("idle");
      setLiveText("");
    }
  }, []);

  const finish = useCallback(() => {
    if (!sessionRef.current) return;
    setState("stopping");
    sessionRef.current.finish();
  }, []);

  const abort = useCallback(() => sessionRef.current?.abort(), []);

  return { supported, state, liveText, listen, finish, abort };
}
