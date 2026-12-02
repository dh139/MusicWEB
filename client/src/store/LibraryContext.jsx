import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useToast } from "./ToastContext";

const LibraryContext = createContext(null);

const KEYS = {
  likes: "rasa:likes",
  playlists: "rasa:playlists",
  recent: "rasa:recent",
};

const LEGACY_GUEST_LIKES = "rasa:guest-likes";

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function persist(key, value) {
  try {
    const raw = JSON.stringify(value);
    if (localStorage.getItem(key) !== raw) localStorage.setItem(key, raw);
  } catch {
    /* storage can be full or unavailable in private mode */
  }
}

function cleanTracks(list) {
  return Array.isArray(list) ? list.filter((track) => track?.id) : [];
}

function readLikes() {
  const stored = readJson(KEYS.likes, null);
  if (Array.isArray(stored)) return cleanTracks(stored);
  // Adopt likes saved by the old guest-only build.
  const legacy = readJson(LEGACY_GUEST_LIKES, []);
  return cleanTracks(legacy);
}

function normalizePlaylist(value) {
  if (!value || typeof value !== "object") return null;
  const tracks = cleanTracks(value.tracks);
  return {
    id: String(value.id || createId("pl")),
    name: String(value.name || "Untitled playlist").slice(0, 80),
    description: String(value.description || "").slice(0, 300),
    tracks,
    createdAt: Number(value.createdAt) || Date.now(),
    updatedAt: Number(value.updatedAt) || Date.now(),
    trackCount: tracks.length,
    art: tracks[0]?.art || value.art || null,
  };
}

function readPlaylists() {
  const stored = readJson(KEYS.playlists, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizePlaylist).filter(Boolean);
}

function readRecent() {
  return cleanTracks(readJson(KEYS.recent, [])).slice(0, 30);
}

function createId(prefix = "id") {
  if (globalThis.crypto?.randomUUID) return `${prefix}_${globalThis.crypto.randomUUID().slice(0, 8)}`;
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

function withMeta(playlist) {
  const tracks = cleanTracks(playlist.tracks);
  return {
    ...playlist,
    tracks,
    updatedAt: Date.now(),
    trackCount: tracks.length,
    art: tracks[0]?.art || playlist.art || null,
  };
}

export function LibraryProvider({ children }) {
  const { toast } = useToast();
  const [likes, setLikes] = useState(readLikes);
  const [playlists, setPlaylists] = useState(readPlaylists);
  const [recent, setRecent] = useState(readRecent);

  const playlistsRef = useRef(playlists);
  playlistsRef.current = playlists;

  /* Write through on every change, and mirror changes made in other tabs. */
  useEffect(() => persist(KEYS.likes, likes), [likes]);
  useEffect(() => persist(KEYS.playlists, playlists), [playlists]);
  useEffect(() => persist(KEYS.recent, recent), [recent]);

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === KEYS.likes) setLikes(readLikes());
      else if (event.key === KEYS.playlists) {
        const next = readPlaylists();
        playlistsRef.current = next;
        setPlaylists(next);
      } else if (event.key === KEYS.recent) setRecent(readRecent());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const commitPlaylists = useCallback((updater) => {
    const next = typeof updater === "function" ? updater(playlistsRef.current) : updater;
    playlistsRef.current = next;
    setPlaylists(next);
  }, []);

  const isLiked = useCallback((trackId) => likes.some((track) => track.id === trackId), [likes]);

  const toggleLike = useCallback(
    (track) => {
      if (!track?.id) return;
      const liked = likes.some((item) => item.id === track.id);
      setLikes((prev) =>
        liked ? prev.filter((item) => item.id !== track.id) : [track, ...prev]
      );
      toast(liked ? "Removed from Liked Songs" : "Saved to Liked Songs");
    },
    [likes, toast]
  );

  const recordPlay = useCallback((track) => {
    if (!track?.id) return;
    setRecent((prev) => [track, ...prev.filter((item) => item.id !== track.id)].slice(0, 30));
  }, []);

  const createPlaylist = useCallback(
    (name, description = "") => {
      const trimmed = String(name || "").trim();
      if (!trimmed) throw new Error("Give your playlist a name.");
      const playlist = normalizePlaylist({
        id: createId("pl"),
        name: trimmed,
        description: String(description || "").trim(),
        tracks: [],
        createdAt: Date.now(),
      });
      commitPlaylists((prev) => [playlist, ...prev]);
      toast("Playlist created");
      return playlist;
    },
    [commitPlaylists, toast]
  );

  const addTrackToPlaylist = useCallback(
    (playlistId, track) => {
      if (!track?.id) return false;
      const playlist = playlistsRef.current.find((item) => item.id === playlistId);
      if (!playlist) {
        toast("That playlist no longer exists", { tone: "info" });
        return false;
      }
      if (playlist.tracks.some((item) => item.id === track.id)) {
        toast("Already in this playlist", { tone: "info" });
        return false;
      }
      commitPlaylists((prev) =>
        prev.map((item) =>
          item.id === playlistId ? withMeta({ ...item, tracks: [...item.tracks, track] }) : item
        )
      );
      toast("Added to playlist");
      return true;
    },
    [commitPlaylists, toast]
  );

  const removeTrackFromPlaylist = useCallback(
    (playlistId, trackId) => {
      commitPlaylists((prev) =>
        prev.map((item) =>
          item.id === playlistId
            ? withMeta({ ...item, tracks: item.tracks.filter((track) => track.id !== trackId) })
            : item
        )
      );
      toast("Removed from playlist");
      return true;
    },
    [commitPlaylists, toast]
  );

  const deletePlaylist = useCallback(
    (playlistId) => {
      commitPlaylists((prev) => prev.filter((item) => item.id !== playlistId));
      toast("Playlist deleted");
      return true;
    },
    [commitPlaylists, toast]
  );

  const value = useMemo(
    () => ({
      likes,
      playlists,
      recent,
      loading: false,
      isLiked,
      toggleLike,
      recordPlay,
      createPlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      deletePlaylist,
    }),
    [
      likes,
      playlists,
      recent,
      isLiked,
      toggleLike,
      recordPlay,
      createPlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      deletePlaylist,
    ]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error("useLibrary must be used inside LibraryProvider");
  return ctx;
}
