import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "./AuthContext";
import { useToast } from "./ToastContext";

const LibraryContext = createContext(null);
const GUEST_KEY = "rasa:guest-likes";

function readGuestLikes() {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((t) => t?.id) : [];
  } catch {
    return [];
  }
}

export function LibraryProvider({ children }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [likes, setLikes] = useState(readGuestLikes);
  const [playlists, setPlaylists] = useState([]);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(false);
  const isAuthed = Boolean(user);

  const refresh = useCallback(async () => {
    if (!user) {
      setLikes(readGuestLikes());
      setPlaylists([]);
      setRecent([]);
      return;
    }
    setLoading(true);
    try {
      const data = await api("/library");
      setLikes(data.likes || []);
      setPlaylists(data.playlists || []);
      setRecent(data.recent || []);
    } catch {
      /* the library simply stays empty if the API is unavailable */
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const isLiked = useCallback((trackId) => likes.some((t) => t.id === trackId), [likes]);

  const toggleLike = useCallback(
    async (track) => {
      if (!track?.id) return;
      const liked = likes.some((t) => t.id === track.id);
      const nextLikes = liked ? likes.filter((t) => t.id !== track.id) : [track, ...likes];

      if (!user) {
        setLikes(nextLikes);
        try {
          localStorage.setItem(GUEST_KEY, JSON.stringify(nextLikes));
        } catch {
          /* storage may be unavailable */
        }
        toast(liked ? "Removed from Liked Songs" : "Saved to Liked Songs");
        return;
      }

      setLikes(nextLikes);
      try {
        const result = await api("/library/likes", { method: "POST", body: { track } });
        toast(result.liked ? "Saved to Liked Songs" : "Removed from Liked Songs");
      } catch (err) {
        setLikes(likes);
        toast(err.message);
      }
    },
    [likes, user, toast]
  );

  const recordPlay = useCallback(
    (track) => {
      if (!track?.id) return;
      setRecent((prev) => [track, ...prev.filter((t) => t.id !== track.id)].slice(0, 20));
      if (user) api("/library/recent", { method: "POST", body: { track } }).catch(() => {});
    },
    [user]
  );

  const createPlaylist = useCallback(
    async (name, description = "") => {
      if (!user) {
        toast("Sign in to create playlists", { tone: "info" });
        return null;
      }
      const trimmed = String(name || "").trim();
      if (!trimmed) throw new Error("Give your playlist a name.");
      try {
        const data = await api("/library/playlists", {
          method: "POST",
          body: { name: trimmed, description: String(description || "").trim() },
        });
        const playlist = {
          id: data.playlist.id,
          name: data.playlist.name,
          description: data.playlist.description || "",
          trackCount: 0,
          art: null,
        };
        setPlaylists((prev) => [playlist, ...prev]);
        toast("Playlist created");
        return playlist;
      } catch (err) {
        toast(err.message);
        throw err;
      }
    },
    [user, toast]
  );

  const addTrackToPlaylist = useCallback(
    async (playlistId, track) => {
      if (!user) {
        toast("Sign in to save playlists", { tone: "info" });
        return false;
      }
      try {
        const data = await api(`/library/playlists/${playlistId}/tracks`, {
          method: "POST",
          body: { track },
        });
        setPlaylists((prev) =>
          prev.map((p) =>
            p.id === playlistId
              ? { ...p, trackCount: data.trackCount, art: p.art || track.art || null }
              : p
          )
        );
        toast("Added to playlist");
        return true;
      } catch (err) {
        toast(err.message);
        return false;
      }
    },
    [user, toast]
  );

  const removeTrackFromPlaylist = useCallback(
    async (playlistId, trackId) => {
      try {
        const data = await api(`/library/playlists/${playlistId}/tracks/${trackId}`, {
          method: "DELETE",
        });
        setPlaylists((prev) =>
          prev.map((p) => (p.id === playlistId ? { ...p, trackCount: data.trackCount } : p))
        );
        toast("Removed from playlist");
        return true;
      } catch (err) {
        toast(err.message);
        return false;
      }
    },
    [toast]
  );

  const deletePlaylist = useCallback(
    async (playlistId) => {
      try {
        await api(`/library/playlists/${playlistId}`, { method: "DELETE" });
        setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
        toast("Playlist deleted");
        return true;
      } catch (err) {
        toast(err.message);
        return false;
      }
    },
    [toast]
  );

  const value = useMemo(
    () => ({
      likes,
      playlists,
      recent,
      loading,
      isAuthed,
      isLiked,
      toggleLike,
      recordPlay,
      createPlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      deletePlaylist,
      refresh,
    }),
    [
      likes,
      playlists,
      recent,
      loading,
      isAuthed,
      isLiked,
      toggleLike,
      recordPlay,
      createPlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      deletePlaylist,
      refresh,
    ]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error("useLibrary must be used inside LibraryProvider");
  return ctx;
}
