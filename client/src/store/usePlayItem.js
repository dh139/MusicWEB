import { useCallback } from "react";
import { musicApi } from "../lib/api";
import { usePlayer } from "./PlayerContext";
import { useToast } from "./ToastContext";

/**
 * Plays any card-like item: a track directly, an album/playlist/artist by
 * fetching its track list first.
 */
export function usePlayItem() {
  const { playQueue } = usePlayer();
  const { toast } = useToast();

  return useCallback(
    async (item, fallbackList = null) => {
      if (!item) return;
      try {
        if (item.kind === "track") {
          playQueue(fallbackList?.length ? fallbackList : [item], fallbackList ? Math.max(0, fallbackList.findIndex((t) => t.id === item.id)) : 0);
          return;
        }
        if (item.kind === "album") {
          const data = await musicApi.album(item.id);
          if (data.tracks?.length) playQueue(data.tracks, 0, data.title);
          return;
        }
        if (item.kind === "playlist") {
          const data = await musicApi.playlist(item.id);
          if (data.tracks?.length) playQueue(data.tracks, 0, data.title);
          return;
        }
        if (item.kind === "artist") {
          const data = await musicApi.artist(item.id);
          const popular = data.sections?.find((s) => s.title === "Popular") || data.sections?.[0];
          if (popular?.items?.length) playQueue(popular.items, 0, data.title || data.name);
          return;
        }
      } catch (err) {
        toast(err.message || "Could not start playback");
      }
    },
    [playQueue, toast]
  );
}
