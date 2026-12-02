import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  ChevronUp,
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
} from "lucide-react";
import { usePlayer } from "../store/PlayerContext";
import { useLibrary } from "../store/LibraryContext";
import { artistNames, cx, formatTime } from "../lib/format";
import { Artwork } from "./ui";
import { LyricsDialog } from "./LyricsDialog";

export default function MobilePlayer() {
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
    queue,
    contextLabel,
    setQueueOpen,
  } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();

  const [expanded, setExpanded] = useState(false);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const touchStart = useRef(null);

  useEffect(() => {
    setTime(0);
    setDuration(current?.durationSeconds || 0);
  }, [current?.id, current?.durationSeconds]);

  useEffect(() => {
    if (!current) return;
    const update = () => {
      const snap = getPlayback();
      setTime(snap.time);
      if (snap.duration) setDuration(snap.duration);
    };
    update();
    const id = window.setInterval(update, 500);
    return () => window.clearInterval(id);
  }, [getPlayback, current?.id, playing]);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (event) => {
      if (event.key === "Escape" && !lyricsOpen) setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded, lyricsOpen]);

  if (!current) return null;

  const maxDuration = duration || current.durationSeconds || 0;
  const progress = maxDuration > 0 ? Math.min(100, Math.max(0, (time / maxDuration) * 100)) : 0;
  const liked = isLiked(current.id);
  const artist = current.artists?.[0];
  const art = current.art?.large || current.art?.medium;
  const bgArt = current.art?.medium || current.art?.large;

  function handleSeek(event) {
    const value = Number(event.target.value);
    setTime(value);
    seek(value);
  }

  function onTouchStart(event) {
    touchStart.current = event.touches[0]?.clientY ?? null;
  }

  function onTouchEnd(event) {
    const start = touchStart.current;
    touchStart.current = null;
    const end = event.changedTouches[0]?.clientY;
    if (start != null && end != null && end - start > 78) setExpanded(false);
  }

  return (
    <>
      <div className="mobile-player">
        <button className="mp-main" onClick={() => setExpanded(true)} aria-label="Open now playing">
          <span className="mp-art">
            <Artwork art={current.art} alt="" size={16} />
          </span>
          <span className="mp-text">
            <span className="mp-title">{current.title}</span>
            <span className="mp-artist">{artistNames(current.artists) || "YouTube Music"}</span>
          </span>
          <span className="mp-expand" aria-hidden="true">
            <ChevronUp size={15} />
          </span>
        </button>
        <div className="mp-controls">
          <button className="icon-btn" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
            {playing ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" />}
          </button>
          <button className="icon-btn" onClick={() => next(false)} aria-label="Next">
            <SkipForward size={19} fill="currentColor" />
          </button>
        </div>
        <div className="mp-bar">
          <span style={{ width: `${progress}%` }} />
        </div>
      </div>

      {expanded
        ? createPortal(
            <div className="mobile-full" role="dialog" aria-modal="true" aria-label="Now playing">
              <div
                className="mf-bg"
                style={bgArt ? { backgroundImage: `url("${bgArt}")` } : undefined}
                aria-hidden="true"
              />
              <div className="mf-scrim" aria-hidden="true" />

              <header className="mf-head" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                <button className="mf-icon" onClick={() => setExpanded(false)} aria-label="Close player">
                  <ChevronDown size={22} />
                </button>
                <div className="mf-head-text">
                  <span>Playing from</span>
                  <b>{contextLabel || "RASA"}</b>
                </div>
                <button className="mf-icon" onClick={() => setQueueOpen(true)} aria-label="Open queue">
                  <ListMusic size={20} />
                </button>
              </header>

              <div className="mf-body">
                <div className="mf-art">
                  <Artwork art={current.art} alt="" size={72} prefer="large" />
                  {playing ? (
                    <span className="mf-eq" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                      <i />
                    </span>
                  ) : null}
                </div>

                <div className="mf-info">
                  <div className="mf-titles">
                    <h2>{current.title}</h2>
                    <p>
                      {artist?.id ? (
                        <span>{artistNames(current.artists)}</span>
                      ) : (
                        artistNames(current.artists) || current.album || "YouTube Music"
                      )}
                    </p>
                  </div>
                  <button
                    className={cx("mf-like", liked && "is-active")}
                    onClick={() => toggleLike(current)}
                    aria-label={liked ? "Remove from Liked Songs" : "Save to Liked Songs"}
                    aria-pressed={liked}
                  >
                    <Heart size={21} fill={liked ? "currentColor" : "none"} />
                  </button>
                </div>

                <div className="mf-seek">
                  <input
                    className="range mf-range"
                    type="range"
                    min={0}
                    max={maxDuration || 1}
                    step={1}
                    value={Math.min(time, maxDuration || 1)}
                    onChange={handleSeek}
                    aria-label="Seek"
                    style={{ "--fill": `${progress}%` }}
                  />
                  <div className="mf-times">
                    <span>{formatTime(time)}</span>
                    <span>{formatTime(maxDuration)}</span>
                  </div>
                </div>

                <div className="mf-controls">
                  <button
                    className={cx("mf-ctrl", shuffle && "is-active")}
                    onClick={toggleShuffle}
                    aria-label="Shuffle"
                    aria-pressed={shuffle}
                  >
                    <Shuffle size={19} />
                  </button>
                  <button className="mf-ctrl" onClick={prev} aria-label="Previous track">
                    <SkipBack size={26} fill="currentColor" />
                  </button>
                  <button
                    className={cx("play-btn mf-play", playing && "is-pause")}
                    onClick={toggle}
                    aria-label={playing ? "Pause" : "Play"}
                  >
                    {playing ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}
                  </button>
                  <button className="mf-ctrl" onClick={() => next(false)} aria-label="Next track">
                    <SkipForward size={26} fill="currentColor" />
                  </button>
                  <button
                    className={cx("mf-ctrl", repeat !== "off" && "is-active")}
                    onClick={cycleRepeat}
                    aria-label={`Repeat ${repeat}`}
                  >
                    {repeat === "one" ? <Repeat1 size={19} /> : <Repeat size={19} />}
                  </button>
                </div>

                <div className="mf-footer">
                  <button
                    className={cx("mf-pill", lyricsOpen && "is-active")}
                    onClick={() => setLyricsOpen(true)}
                  >
                    <Mic2 size={16} /> Lyrics
                  </button>
                  <button className="mf-pill" onClick={() => setQueueOpen(true)}>
                    <ListMusic size={16} /> Queue{queue.length ? ` · ${queue.length}` : ""}
                  </button>
                  <span className="mf-source">YouTube Music</span>
                </div>
              </div>

              {lyricsOpen ? <LyricsDialog track={current} onClose={() => setLyricsOpen(false)} /> : null}
            </div>,
            document.body
          )
        : null}
    </>
  );
}
