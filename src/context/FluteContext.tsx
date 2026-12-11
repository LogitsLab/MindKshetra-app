import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { usePathname } from "expo-router";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";
import {
  FLUTE_DEFAULTS,
  FLUTE_PREFS_KEY,
  FLUTE_VOLUME,
  fluteHeld,
  fluteQuietOn,
  onFluteHold,
  parseFlutePrefs,
  type FluteLevel,
  type FlutePrefs,
} from "@/audio/flute";

/**
 * The background flute (design: Sound › A, the app half). One looping player
 * for the whole app.
 *
 * - Plays softly when MindKshetra opens, if that is on (it is by default).
 * - The switch beside You pauses it for the rest of this visit, or plays it.
 * - Steps aside, and comes back after, while a verse or chapter plays, while
 *   the app is in the background, and on quiet screens; never on Care.
 * - Plays as "ambient" audio: it mixes with other apps instead of stopping
 *   them, and the silent switch silences it. Spoken audio (verses, japa,
 *   sessions) sets its own mode each time it starts.
 */

const SOURCE = require("../../assets/audio/flute-kiran-baral-krishna-theme.m4a");

/** "Paused for this visit": lasts until the app is closed. */
let pausedThisVisit = false;

type FluteApi = {
  /** Sound is coming out now. */
  playing: boolean;
  /** The person wants it on (it may be waiting for a verse to end). */
  on: boolean;
  prefs: FlutePrefs;
  toggle: () => void;
  setLevel: (l: FluteLevel) => void;
  /** Settings › Sound: on also plays now; off also pauses now. */
  setEnabled: (on: boolean) => void;
};

const FluteContext = createContext<FluteApi | null>(null);

const FALLBACK: FluteApi = {
  playing: false,
  on: false,
  prefs: FLUTE_DEFAULTS,
  toggle: () => undefined,
  setLevel: () => undefined,
  setEnabled: () => undefined,
};

export function useFlute(): FluteApi {
  return useContext(FluteContext) ?? FALLBACK;
}

export function FluteProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [prefs, setPrefs] = useState<FlutePrefs>(FLUTE_DEFAULTS);
  const [ready, setReady] = useState(false);
  const [wanted, setWanted] = useState(false);
  const [held, setHeld] = useState(false);
  const [active, setActive] = useState(AppState.currentState === "active");
  const [playing, setPlaying] = useState(false);
  const player = useRef<AudioPlayer | null>(null);
  const fade = useRef<ReturnType<typeof setInterval> | null>(null);
  const gen = useRef(0);

  const quiet = fluteQuietOn(pathname);
  const shouldPlay = ready && wanted && !held && !quiet && active;

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(FLUTE_PREFS_KEY)
      .catch(() => null)
      .then((raw) => {
        if (!alive) return;
        const p = parseFlutePrefs(raw);
        setPrefs(p);
        setWanted(p.autoplay && !pausedThisVisit);
        setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  // Step aside at once; come back only after 1.5 s of quiet, so a chapter
  // playing verse after verse does not let the flute in between them.
  useEffect(() => {
    let settle: ReturnType<typeof setTimeout> | null = null;
    const off = onFluteHold((h) => {
      if (settle) clearTimeout(settle);
      settle = null;
      if (h) setHeld(true);
      else settle = setTimeout(() => setHeld(false), 1500);
    });
    return () => {
      off();
      if (settle) clearTimeout(settle);
    };
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setActive(s === "active"));
    return () => sub.remove();
  }, []);

  const ensurePlayer = useCallback(() => {
    if (player.current) return player.current;
    const p = createAudioPlayer(SOURCE);
    p.loop = true;
    p.volume = 0;
    p.addListener("playbackStatusUpdate", (s) => setPlaying(Boolean(s.playing)));
    player.current = p;
    return p;
  }, []);

  const fadeTo = useCallback((target: number, ms: number, done?: () => void) => {
    const p = player.current;
    if (!p) return;
    if (fade.current) clearInterval(fade.current);
    const steps = Math.max(1, Math.round(ms / 50));
    const from = p.volume;
    let i = 0;
    fade.current = setInterval(() => {
      i += 1;
      try {
        p.volume = Math.max(0, Math.min(1, from + (target - from) * (i / steps)));
      } catch {
        /* released */
      }
      if (i >= steps) {
        if (fade.current) clearInterval(fade.current);
        fade.current = null;
        done?.();
      }
    }, 50);
  }, []);

  useEffect(() => {
    const my = ++gen.current;
    const target = FLUTE_VOLUME[prefs.level];
    if (shouldPlay) {
      void (async () => {
        if (fluteHeld()) return;
        try {
          await setAudioModeAsync({
            playsInSilentMode: false,
            interruptionMode: "mixWithOthers",
            shouldPlayInBackground: false,
            allowsRecording: false,
          });
        } catch {
          /* play with whatever mode is set */
        }
        // A verse may have started while the mode was being set: it sets its
        // own mode next, and the flute stays aside.
        if (my !== gen.current || fluteHeld()) return;
        try {
          const p = ensurePlayer();
          if (!p.playing) {
            p.volume = 0;
            p.play();
          }
          fadeTo(target, 2500);
        } catch {
          /* no audio on this device: stay quiet */
        }
      })();
    } else if (player.current) {
      const p = player.current;
      fadeTo(0, 600, () => {
        if (my !== gen.current) return;
        try {
          p.pause();
        } catch {
          /* released */
        }
      });
    }
  }, [shouldPlay, prefs.level, ensurePlayer, fadeTo]);

  useEffect(
    () => () => {
      if (fade.current) clearInterval(fade.current);
      try {
        player.current?.remove();
      } catch {
        /* already released */
      }
      player.current = null;
    },
    []
  );

  const save = useCallback((next: FlutePrefs) => {
    void AsyncStorage.setItem(FLUTE_PREFS_KEY, JSON.stringify(next)).catch(() => undefined);
  }, []);

  const toggle = useCallback(() => {
    setWanted((w) => {
      pausedThisVisit = w;
      return !w;
    });
  }, []);

  const setLevel = useCallback(
    (level: FluteLevel) => {
      setPrefs((p) => {
        const next = { ...p, level };
        save(next);
        return next;
      });
    },
    [save]
  );

  const setEnabled = useCallback(
    (on: boolean) => {
      setPrefs((p) => {
        const next = { ...p, autoplay: on };
        save(next);
        return next;
      });
      pausedThisVisit = !on;
      setWanted(on);
    },
    [save]
  );

  const api = useMemo<FluteApi>(
    () => ({ playing, on: wanted, prefs, toggle, setLevel, setEnabled }),
    [playing, wanted, prefs, toggle, setLevel, setEnabled]
  );

  return <FluteContext.Provider value={api}>{children}</FluteContext.Provider>;
}
