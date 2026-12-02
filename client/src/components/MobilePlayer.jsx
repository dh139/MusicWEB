import { useEffect, useState } from "react";
import { Pause, Play, SkipForward } from "lucide-react";
import { usePlayer } from "../store/PlayerContext";
import { artistNames } from "../lib/format";
import { Artwork } from "./ui";

export default function MobilePlayer() {
  const { current, playing, toggle, next, getPlayback, setQueueOpen } = usePlayer();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!current) return;
    const update = () => {
      const snap = getPlayback();
      if (snap.duration) setProgress((snap.time / snap.duration) * 100);
    };
    update();
    const id = window.setInterval(update, 700);
    return () => window.clearInterval(id);
  }, [getPlayback, current?.id, playing]);

  if (!current) return null;

  return (
    <div className="mobile-player">
      <button
        className="mp-art"
        onClick={() => setQueueOpen(true)}
        aria-label="Open queue"
        style={{ position: "relative" }}
      >
        <Artwork art={current.art} alt="" size={16} />
      </button>
      <div className="mp-text" onClick={() => setQueueOpen(true)}>
        <div className="mp-title">{current.title}</div>
        <div className="mp-artist">{artistNames(current.artists)}</div>
      </div>
      <button className="icon-btn" onClick={toggle} aria-label={playing ? "Pause" : "Play"} style={{ color: "var(--text)" }}>
        {playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
      </button>
      <button className="icon-btn" onClick={() => next(false)} aria-label="Next" style={{ color: "var(--text)" }}>
        <SkipForward size={18} fill="currentColor" />
      </button>
      <div className="mp-bar">
        <span style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
      </div>
    </div>
  );
}
