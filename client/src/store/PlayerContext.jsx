import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { loadYouTubeAPI } from "../lib/youtube";
import { artistNames } from "../lib/format";
import { applyPalette, fallbackPalette, paletteFromArtwork } from "../lib/colors";
import { useLibrary } from "./LibraryContext";
import { useToast } from "./ToastContext";

const PlayerContext = createContext(null);

function randomIndex(length, exclude) {
  if (length <= 1) return 0;
  let candidate = exclude;
  while (candidate === exclude) candidate = Math.floor(Math.random() * length);
  return candidate;
}

export function PlayerProvider({ children }) {
  const { toast } = useToast();
  const { recordPlay } = useLibrary();

  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState("off");
  const [contextLabel, setContextLabel] = useState("");
  const [queueOpen, setQueueOpen] = useState(false);
  const [volume, setVolumeState] = useState(() => {
    const stored = localStorage.getItem("rasa:volume");
    const parsed = Number(stored);
    return stored !== null && Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 0.8;
  });

  const playerRef = useRef(null);
  const mountRef = useRef(null);
  const loadedRef = useRef(null);
  const stateRef = useRef({ queue, index, repeat, shuffle, volume });
  const actionsRef = useRef({});
  const sessionRef = useRef(0);
  const recordedRef = useRef(null);
  const errorCountRef = useRef(0);
  const wantPlayRef = useRef(false);

  const current = queue[index] || null;

  stateRef.current = { queue, index, repeat, shuffle, volume };

  /* ------------------------------ start a track ----------------------------- */
  const startTrack = useCallback((track) => {
    if (!track?.id) return;
    sessionRef.current += 1;
    recordedRef.current = null;
    wantPlayRef.current = true;
    const player = playerRef.current;
    if (!player?.loadVideoById) {
      loadedRef.current = null;
      return;
    }
    loadedRef.current = track.id;
    try {
      player.loadVideoById({ videoId: track.id });
      player.playVideo();
    } catch {
      loadedRef.current = null;
    }
  }, []);

  /* -------------------------------- the player ------------------------------ */
  useEffect(() => {
    let cancelled = false;
    loadYouTubeAPI()
      .then((YT) => {
        if (cancelled || !mountRef.current) return;
        // The IFrame API replaces the element it is given, so hand it a child
        // node of our own. React keeps ownership of the wrapper and never sees
        // the swapped node.
        const host = document.createElement("div");
        mountRef.current.appendChild(host);
        playerRef.current = new YT.Player(host, {
          width: 200,
          height: 200,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              if (cancelled) return;
              setReady(true);
              const player = playerRef.current;
              player.setVolume(Math.round((stateRef.current.volume || 0.8) * 100));
            },
            onStateChange: (event) => {
              const YTS = window.YT?.PlayerState || {};
              if (event.data === YTS.PLAYING) {
                errorCountRef.current = 0;
                setPlaying(true);
              } else if (event.data === YTS.PAUSED) {
                setPlaying(false);
              } else if (event.data === YTS.ENDED) {
                actionsRef.current.onEnded?.();
              }
            },
            onError: () => {
              actionsRef.current.onError?.();
            },
          },
        });
      })
      .catch(() => {
        /* the shell still works as a browse-only experience */
      });

    return () => {
      cancelled = true;
      try {
        playerRef.current?.destroy?.();
      } catch {
        /* ignore teardown errors */
      }
      mountRef.current?.replaceChildren?.();
    };
  }, []);

  /* --------------------- load whatever track is current --------------------- */
  useEffect(() => {
    if (!ready) return;
    const track = stateRef.current.queue[stateRef.current.index];
    if (!track?.id || loadedRef.current === track.id) return;
    startTrack(track);
  }, [ready, queue, index, startTrack]);

  /* ------------------------ keep playing in the background ------------------ */
  useEffect(() => {
    const resumeIfNeeded = () => {
      if (!wantPlayRef.current) return;
      const player = playerRef.current;
      if (!player?.getPlayerState) return;
      const states = window.YT?.PlayerState || {};
      const state = player.getPlayerState();
      if (state !== states.PLAYING && state !== states.BUFFERING) {
        try {
          player.playVideo?.();
        } catch {
          /* the browser may require a fresh gesture */
        }
      }
    };
    const onVisibility = () => {
      resumeIfNeeded();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", resumeIfNeeded);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", resumeIfNeeded);
    };
  }, []);

  /* --------------------------------- volume -------------------------------- */
  const setVolume = useCallback((value) => {
    const next = Math.min(1, Math.max(0, Number(value) || 0));
    setVolumeState(next);
    localStorage.setItem("rasa:volume", String(next));
    playerRef.current?.setVolume?.(Math.round(next * 100));
  }, []);

  /* ------------------------------ queue actions ----------------------------- */
  const playQueue = useCallback(
    (tracks = [], startIndex = 0, label = "") => {
      const list = (Array.isArray(tracks) ? tracks : []).filter((t) => t?.id);
      if (!list.length) return;
      const target = Math.min(Math.max(Number(startIndex) || 0, 0), list.length - 1);
      const track = list[target];

      setQueue(list);
      setIndex(target);
      setContextLabel(label || "");
      setPlaying(true);

      if (playerRef.current?.loadVideoById) {
        if (loadedRef.current === track.id) playerRef.current.playVideo();
        else startTrack(track);
      }
    },
    [startTrack]
  );

  const playTrack = useCallback(
    (track, list = null) => {
      if (!track?.id) return;
      if (Array.isArray(list) && list.length) {
        const startIndex = Math.max(0, list.findIndex((t) => t?.id === track.id));
        playQueue(list, startIndex);
      } else {
        playQueue([track], 0);
      }
    },
    [playQueue]
  );

  const toggle = useCallback(() => {
    if (!current) return;
    const player = playerRef.current;
    if (playing) {
      wantPlayRef.current = false;
      player?.pauseVideo?.();
      setPlaying(false);
    } else {
      if (!player?.loadVideoById) return;
      wantPlayRef.current = true;
      if (loadedRef.current !== current.id) startTrack(current);
      else player.playVideo?.();
      setPlaying(true);
    }
  }, [current, playing, startTrack]);

  const next = useCallback(
    (auto = false) => {
      const snap = stateRef.current;
      if (!snap.queue.length) return;

      if (auto && snap.repeat === "one") {
        wantPlayRef.current = true;
        playerRef.current?.seekTo?.(0, true);
        playerRef.current?.playVideo?.();
        return;
      }

      let target;
      if (snap.shuffle && snap.queue.length > 1) target = randomIndex(snap.queue.length, snap.index);
      else if (snap.index + 1 < snap.queue.length) target = snap.index + 1;
      else if (snap.repeat === "all") target = 0;
      else if (auto) {
        wantPlayRef.current = false;
        setPlaying(false);
        return;
      } else target = 0;

      wantPlayRef.current = true;
      setIndex(target);
      setPlaying(true);
      startTrack(snap.queue[target]);
    },
    [startTrack]
  );

  const prev = useCallback(() => {
    const snap = stateRef.current;
    if (!snap.queue.length) return;
    const player = playerRef.current;
    if (snap.queue.length === 1) {
      wantPlayRef.current = true;
      player?.seekTo?.(0, true);
      player?.playVideo?.();
      return;
    }
    const target = snap.index - 1 >= 0 ? snap.index - 1 : snap.queue.length - 1;
    wantPlayRef.current = true;
    setIndex(target);
    setPlaying(true);
    startTrack(snap.queue[target]);
  }, [startTrack]);

  const seek = useCallback((seconds) => {
    playerRef.current?.seekTo?.(Math.max(0, Number(seconds) || 0), true);
  }, []);

  const getPlayback = useCallback(() => {
    const player = playerRef.current;
    return {
      time: player?.getCurrentTime?.() || 0,
      duration: player?.getDuration?.() || 0,
    };
  }, []);

  const toggleShuffle = useCallback(() => setShuffle((v) => !v), []);

  const cycleRepeat = useCallback(() => {
    setRepeat((value) => (value === "off" ? "all" : value === "all" ? "one" : "off"));
  }, []);

  const addToQueue = useCallback((track) => {
    if (!track?.id) return;
    setQueue((prev) => {
      if (!prev.length) {
        setIndex(0);
        return [track];
      }
      return [...prev, track];
    });
  }, []);

  const playAt = useCallback(
    (target) => {
      const snap = stateRef.current;
      if (!snap.queue[target]) return;
      wantPlayRef.current = true;
      setIndex(target);
      setPlaying(true);
      startTrack(snap.queue[target]);
    },
    [startTrack]
  );

  const removeFromQueue = useCallback(
    (target) => {
      const snap = stateRef.current;
      if (target < 0 || target >= snap.queue.length) return;
      const nextQueue = snap.queue.filter((_, i) => i !== target);
      setQueue(nextQueue);

      if (!nextQueue.length) {
        loadedRef.current = null;
        wantPlayRef.current = false;
        setPlaying(false);
        setIndex(0);
        playerRef.current?.stopVideo?.();
        return;
      }
      if (target < snap.index) {
        setIndex(snap.index - 1);
      } else if (target === snap.index) {
        const at = Math.min(snap.index, nextQueue.length - 1);
        setIndex(at);
        startTrack(nextQueue[at]);
      }
    },
    [startTrack]
  );

  /* ------------------------- ended / error behaviour ------------------------ */
  actionsRef.current.onEnded = () => next(true);
  actionsRef.current.onError = () => {
    errorCountRef.current += 1;
    setPlaying(false);
    if (errorCountRef.current > 2) {
      toast("Playback keeps failing. Try another song.", { tone: "info" });
      return;
    }
    toast("That track can't be played — skipping", { tone: "info" });
    window.setTimeout(() => next(true), 600);
  };

  /* --------------------------- media session glue --------------------------- */
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    if (!current) {
      try {
        navigator.mediaSession.metadata = null;
      } catch {
        /* best-effort */
      }
      return;
    }
    const art = current.art?.large || current.art?.medium;
    const setHandler = (action, handler) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        /* action is not supported on this browser */
      }
    };
    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: current.title || "",
        artist: artistNames(current.artists) || "Unknown artist",
        album: current.album || "RASA",
        artwork: art ? [{ src: art, sizes: "512x512", type: "image/jpeg" }] : [],
      });
    } catch {
      /* metadata is optional */
    }
    setHandler("play", () => {
      wantPlayRef.current = true;
      playerRef.current?.playVideo?.();
      setPlaying(true);
    });
    setHandler("pause", () => {
      wantPlayRef.current = false;
      playerRef.current?.pauseVideo?.();
      setPlaying(false);
    });
    setHandler("nexttrack", () => next(false));
    setHandler("previoustrack", () => prev());
    setHandler("seekbackward", (event) => seek(getPlayback().time - (event.seekOffset || 10)));
    setHandler("seekforward", (event) => seek(getPlayback().time + (event.seekOffset || 10)));
    setHandler("seekto", (event) => {
      if (typeof event.seekTime === "number") seek(event.seekTime);
    });
  }, [current, next, prev, seek, getPlayback]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.playbackState = playing ? "playing" : "paused";
    } catch {
      /* best-effort */
    }
  }, [playing]);

  /* ------------------- colour theme follows the current song ---------------- */
  useEffect(() => {
    if (!current) {
      applyPalette(null);
      return;
    }
    const seed = current.id || current.title || "";
    const art = current.art?.large || current.art?.medium || current.art?.small;
    applyPalette(fallbackPalette(seed));
    let alive = true;
    paletteFromArtwork(art, seed).then((palette) => {
      if (alive) applyPalette(palette);
    });
    return () => {
      alive = false;
    };
  }, [current?.id, current?.art?.large, current?.art?.medium, current?.art?.small]);

  /* ----------------------------- history logging ---------------------------- */
  useEffect(() => {
    if (!playing || !current || recordedRef.current === current.id) return;
    const timer = window.setTimeout(() => {
      recordedRef.current = current.id;
      recordPlay(current);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [playing, current, recordPlay]);

  const value = useMemo(
    () => ({
      queue,
      index,
      current,
      playing,
      ready,
      shuffle,
      repeat,
      volume,
      contextLabel,
      queueOpen,
      setQueueOpen,
      playQueue,
      playTrack,
      toggle,
      next,
      prev,
      seek,
      getPlayback,
      setVolume,
      toggleShuffle,
      cycleRepeat,
      addToQueue,
      playAt,
      removeFromQueue,
    }),
    [
      queue,
      index,
      current,
      playing,
      ready,
      shuffle,
      repeat,
      volume,
      contextLabel,
      queueOpen,
      playQueue,
      playTrack,
      toggle,
      next,
      prev,
      seek,
      getPlayback,
      setVolume,
      toggleShuffle,
      cycleRepeat,
      addToQueue,
      playAt,
      removeFromQueue,
    ]
  );

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <div ref={mountRef} className="yt-player-mount" aria-hidden="true" />
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside PlayerProvider");
  return ctx;
}
