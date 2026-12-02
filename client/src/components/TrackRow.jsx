import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Heart,
  MoreHorizontal,
  Pause,
  Play,
  ListEnd,
  ListMusic,
  Radio,
  Disc3,
  User,
  Trash2,
} from "lucide-react";
import { createPortal } from "react-dom";
import { usePlayer } from "../store/PlayerContext";
import { useLibrary } from "../store/LibraryContext";
import { useToast } from "../store/ToastContext";
import { musicApi } from "../lib/api";
import { artistNames, cx, formatTime } from "../lib/format";
import { Artwork } from "./ui";
import { AddToPlaylistDialog } from "./Dialogs";

function TrackMenu({ anchor, track, onClose, onAddToPlaylist, onRemove, removeLabel = "Remove from playlist" }) {
  const { addToQueue, playQueue } = usePlayer();
  const { toggleLike, isLiked } = useLibrary();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [loadingRadio, setLoadingRadio] = useState(false);

  const liked = isLiked(track.id);
  const artist = track.artists?.[0];
  const top = Math.max(8, Math.min(anchor.bottom + 6, window.innerHeight - 300));
  const left = Math.max(8, Math.min(anchor.left - 170, window.innerWidth - 236));

  async function startRadio() {
    setLoadingRadio(true);
    onClose();
    try {
      const data = await musicApi.upnext(track.id, 30);
      if (data.tracks?.length) {
        playQueue(data.tracks, 0, `Radio · ${track.title}`);
      } else {
        toast("No radio found for this song", { tone: "info" });
      }
    } catch (err) {
      toast(err.message);
    } finally {
      setLoadingRadio(false);
    }
  }

  return createPortal(
    <>
      <div className="menu-backdrop" onMouseDown={onClose} />
      <div className="menu" style={{ position: "fixed", top, left }} role="menu">
        <button
          className="menu-item"
          onClick={() => {
            addToQueue(track);
            toast("Added to queue");
            onClose();
          }}
        >
          <ListEnd size={16} /> Add to queue
        </button>
        <button
          className="menu-item"
          onClick={() => {
            onClose();
            onAddToPlaylist?.(track);
          }}
        >
          <ListMusic size={16} /> Add to playlist
        </button>
        <button className="menu-item" onClick={startRadio} disabled={loadingRadio}>
          <Radio size={16} /> Start radio
        </button>
        <button
          className="menu-item"
          onClick={() => {
            toggleLike(track);
            onClose();
          }}
        >
          <Heart size={16} fill={liked ? "currentColor" : "none"} />{" "}
          {liked ? "Remove from Liked Songs" : "Save to Liked Songs"}
        </button>
        {track.albumId ? (
          <button
            className="menu-item"
            onClick={() => {
              navigate(`/app/album/${track.albumId}`);
              onClose();
            }}
          >
            <Disc3 size={16} /> Go to album
          </button>
        ) : null}
        {artist?.id ? (
          <button
            className="menu-item"
            onClick={() => {
              navigate(`/app/artist/${artist.id}`);
              onClose();
            }}
          >
            <User size={16} /> Go to artist
          </button>
        ) : null}
        {onRemove ? (
          <button
            className="menu-item danger"
            onClick={() => {
              onRemove(track);
              onClose();
            }}
          >
            <Trash2 size={16} /> {removeLabel}
          </button>
        ) : null}
      </div>
    </>,
    document.body
  );
}

export function TrackRow({ track, index, list, contextLabel = "", showAlbum = true, onRemove, removeLabel }) {
  const { current, playing, playTrack, toggle } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [playlistTrack, setPlaylistTrack] = useState(null);

  if (!track?.id) return null;

  const isCurrent = current?.id === track.id;
  const liked = isLiked(track.id);
  const artist = track.artists?.[0];

  return (
    <div
      className={cx("track-row", isCurrent && "is-current")}
      role="button"
      tabIndex={0}
      aria-label={`Play ${track.title}`}
      onClick={() => playTrack(track, list)}
      onKeyDown={(e) => {
        if (e.key === "Enter") playTrack(track, list);
      }}
    >
      <div className="track-index">
        <span className="num">
          {isCurrent && playing ? (
            <span className="equalizer" aria-label="Now playing">
              <span />
              <span />
              <span />
            </span>
          ) : isCurrent ? (
            <Play size={11} fill="currentColor" />
          ) : (
            index + 1
          )}
        </span>
        <span className="row-play">
          <button
            aria-label={isCurrent && playing ? "Pause" : "Play"}
            onClick={(e) => {
              e.stopPropagation();
              if (isCurrent) {
                toggle();
              } else {
                playTrack(track, list);
              }
            }}
          >
            {isCurrent && playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
          </button>
        </span>
      </div>

      <div className="track-art">
        <Artwork art={track.art} alt="" size={16} />
      </div>

      <div className="track-main">
        <div className="track-text">
          <div className="track-title">
            {track.title}
            {track.explicit ? <span className="tag-explicit" style={{ marginLeft: 6 }}>E</span> : null}
          </div>
          <div className="track-artist">
            {artist?.id ? (
              <Link to={`/app/artist/${artist.id}`} onClick={(e) => e.stopPropagation()}>
                {artistNames(track.artists)}
              </Link>
            ) : (
              artistNames(track.artists) || (track.views ? `${track.views} views` : "YouTube Music")
            )}
          </div>
        </div>
      </div>

      {showAlbum ? (
        track.albumId ? (
          <Link
            className="track-album"
            to={`/app/album/${track.albumId}`}
            onClick={(e) => e.stopPropagation()}
          >
            {track.album}
          </Link>
        ) : (
          <span className="track-album">{track.album || ""}</span>
        )
      ) : (
        <span className="track-album" />
      )}

      <div className="track-dur">
        <button
          className={cx("icon-btn like-btn", liked && "is-active")}
          style={{ width: 34, height: 34 }}
          aria-label={liked ? "Remove from Liked Songs" : "Save to Liked Songs"}
          aria-pressed={liked}
          onClick={(e) => {
            e.stopPropagation();
            toggleLike(track);
          }}
        >
          <Heart size={15} fill={liked ? "currentColor" : "none"} />
        </button>
        <span style={{ minWidth: 38, textAlign: "right" }}>
          {track.duration || (track.durationSeconds ? formatTime(track.durationSeconds) : "")}
        </span>
        <button
          className="icon-btn row-more"
          style={{ width: 32, height: 32 }}
          aria-label="More options"
          onClick={(e) => {
            e.stopPropagation();
            setMenuAnchor(e.currentTarget.getBoundingClientRect());
          }}
        >
          <MoreHorizontal size={17} />
        </button>
      </div>

      {menuAnchor ? (
        <TrackMenu
          anchor={menuAnchor}
          track={track}
          onRemove={onRemove}
          removeLabel={removeLabel}
          onAddToPlaylist={setPlaylistTrack}
          onClose={() => setMenuAnchor(null)}
        />
      ) : null}

      {playlistTrack ? (
        <AddToPlaylistDialog track={playlistTrack} onClose={() => setPlaylistTrack(null)} />
      ) : null}
    </div>
  );
}
