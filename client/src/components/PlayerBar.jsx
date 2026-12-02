import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AudioLines,
  Heart,
  ListMusic,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { usePlayer } from "../store/PlayerContext";
import { useLibrary } from "../store/LibraryContext";
import { artistNames, cx, formatTime } from "../lib/format";
import { Artwork } from "./ui";
import { LyricsDialog } from "./LyricsDialog";

export default function PlayerBar() {
  const {
    current,
    playing,
    toggle,
    next,
    prev,
    seek,
    getPlayback,
    shuffle,
    toggleShuffle,
    repeat,
    cycleRepeat,
    volume,
    setVolume,
    queue,
    queueOpen,
    setQueueOpen,
    contextLabel,
  } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();

  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const lastVolume = useRef(volume || 0.8);

  useEffect(() => {
    setTime(0);
    setDuration(current?.durationSeconds || 0);
  }, [current?.id, current?.durationSeconds]);

  useEffect(() => {
    const update = () => {
      const snap = getPlayback();
      setTime(snap.time);
      if (snap.duration) setDuration(snap.duration);
    };
    update();
    const id = window.setInterval(update, 500);
    return () => window.clearInterval(id);
  }, [getPlayback, current?.id, playing]);

  const maxDuration = duration || current?.durationSeconds || 0;
  const progress = maxDuration > 0 ? Math.min(100, (time / maxDuration) * 100) : 0;
  const liked = current ? isLiked(current.id) : false;
  const artist = current?.artists?.[0];

  function handleSeek(e) {
    const value = Number(e.target.value);
    setTime(value);
    seek(value);
  }

  function muteToggle() {
    if (volume > 0) {
      lastVolume.current = volume;
      setVolume(0);
    } else {
      setVolume(lastVolume.current || 0.8);
    }
  }

  useEffect(() => {
    const onKey = (event) => {
      const target = event.target;
      if (target?.closest?.("input, textarea, select, button, a, [contenteditable='true']")) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.code === "Space") {
        event.preventDefault();
        toggle();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        next(false);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        prev();
      } else if (event.key.toLowerCase() === "m") {
        muteToggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toggle, next, prev, volume]);

  return (
    <div className="player-shell">
      <div className={cx("player", current ? "has-track" : "is-idle")}>
        <div className="player-now">
          {current ? (
            <>
              <div className="player-art">
                <Artwork art={current.art} alt="" size={18} />
                {playing ? (
                  <span className="art-eq" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                ) : null}
              </div>
              <div className="player-text">
                {current.albumId ? (
                  <Link className="player-title" to={`/app/album/${current.albumId}`}>
                    {current.title}
                  </Link>
                ) : (
                  <div className="player-title">{current.title}</div>
                )}
                <div className="player-artist">
                  {artist?.id ? (
                    <Link to={`/app/artist/${artist.id}`}>{artistNames(current.artists)}</Link>
                  ) : (
                    artistNames(current.artists) || (current.views ? `${current.views} views` : "YouTube Music")
                  )}
                </div>
              </div>
              <button
                className={cx("icon-btn player-like", liked && "is-active")}
                onClick={() => current && toggleLike(current)}
                aria-label={liked ? "Remove from Liked Songs" : "Save to Liked Songs"}
                aria-pressed={liked}
              >
                <Heart size={16} fill={liked ? "currentColor" : "none"} />
              </button>
            </>
          ) : (
            <div className="player-empty">
              <span className="player-idle-mark">
                <AudioLines size={18} />
              </span>
              <span>
                <b>Nothing playing</b>
                <small>Pick a song to start listening</small>
              </span>
            </div>
          )}
        </div>

        <div className="player-center">
          <div className="player-controls">
            <button
              className={cx("icon-btn", shuffle && "is-active")}
              onClick={toggleShuffle}
              aria-label="Shuffle"
              aria-pressed={shuffle}
              title="Shuffle"
            >
              <Shuffle size={16} />
            </button>
            <button className="icon-btn" onClick={prev} aria-label="Previous track" disabled={!current}>
              <SkipBack size={18} fill="currentColor" />
            </button>
            <button
              className={cx("play-btn", playing && "is-pause")}
              onClick={toggle}
              disabled={!current}
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
            </button>
            <button className="icon-btn" onClick={() => next(false)} aria-label="Next track" disabled={!current}>
              <SkipForward size={18} fill="currentColor" />
            </button>
            <button
              className={cx("icon-btn", repeat !== "off" && "is-active")}
              onClick={cycleRepeat}
              aria-label={`Repeat ${repeat}`}
              title={`Repeat ${repeat}`}
            >
              {repeat === "one" ? <Repeat1 size={16} /> : <Repeat size={16} />}
            </button>
          </div>

          <div className="player-timeline">
            <span className="time">{formatTime(time)}</span>
            <input
              className="range progress-range"
              type="range"
              min={0}
              max={maxDuration || 1}
              step={1}
              value={Math.min(time, maxDuration || 1)}
              onChange={handleSeek}
              aria-label="Seek"
              style={{ "--fill": `${progress}%` }}
              disabled={!current}
            />
            <span className="time">{formatTime(maxDuration)}</span>
          </div>
        </div>

        <div className="player-right">
          <div className="player-tools">
            <button
              className="icon-btn"
              onClick={() => setLyricsOpen(true)}
              aria-label="Lyrics"
              title="Lyrics"
              disabled={!current}
            >
              <Mic2 size={17} />
            </button>
            <button
              className={cx("icon-btn queue-toggle", queueOpen && "is-active")}
              onClick={() => setQueueOpen(!queueOpen)}
              aria-label="Queue"
              title="Queue"
            >
              <ListMusic size={17} />
              {queue.length ? <span className="tool-badge">{queue.length > 99 ? "99+" : queue.length}</span> : null}
            </button>
          </div>
          <div className="volume-wrap">
            <button className="icon-btn" onClick={muteToggle} aria-label="Mute" title="Mute">
              {volume === 0 ? <VolumeX size={17} /> : volume < 0.5 ? <Volume1 size={17} /> : <Volume2 size={17} />}
            </button>
            <input
              className="range volume-range"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume"
              style={{ "--fill": `${volume * 100}%` }}
            />
          </div>
        </div>
      </div>

      {lyricsOpen && current ? <LyricsDialog track={current} onClose={() => setLyricsOpen(false)} /> : null}
      {contextLabel ? <span className="sr-only">Playing from {contextLabel}</span> : null}
    </div>
  );
}
