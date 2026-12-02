import { createPortal } from "react-dom";
import { Pause, Play, Trash2, X } from "lucide-react";
import { usePlayer } from "../store/PlayerContext";
import { artistNames, cx } from "../lib/format";
import { Artwork } from "./ui";

export default function QueuePanel() {
  const { queueOpen, setQueueOpen, queue, index, current, playing, playAt, removeFromQueue, toggle, contextLabel } =
    usePlayer();

  if (!queueOpen) return null;

  return createPortal(
    <>
      <button className="queue-backdrop" aria-label="Close queue" onClick={() => setQueueOpen(false)} />
      <aside className="queue-panel" aria-label="Play queue">
        <div className="queue-head">
          <h3>Queue</h3>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            {current ? (
              <button
                className="btn btn-ghost btn-sm"
                onClick={toggle}
                style={{ height: 32, padding: "0 12px", fontSize: 12.5 }}
              >
                {playing ? (
                  <>
                    <Pause size={13} fill="currentColor" /> Pause
                  </>
                ) : (
                  <>
                    <Play size={13} fill="currentColor" /> Play
                  </>
                )}
              </button>
            ) : null}
            <button className="icon-btn" onClick={() => setQueueOpen(false)} aria-label="Close queue">
              <X size={18} />
            </button>
          </div>
        </div>
        {contextLabel ? <div className="queue-context">Playing from · {contextLabel}</div> : null}

        <div className="queue-list">
          {queue.length === 0 ? (
            <div className="empty" style={{ padding: "40px 16px" }}>
              <h3 style={{ fontSize: 17 }}>Your queue is empty</h3>
              <p>Play a song and it will show up here.</p>
            </div>
          ) : (
            queue.map((track, i) => {
              const isCurrent = i === index;
              return (
                <div
                  key={`${track.id}-${i}`}
                  className={cx("queue-item", isCurrent && "is-current")}
                  role="button"
                  tabIndex={0}
                  onClick={() => playAt(i)}
                  onKeyDown={(e) => e.key === "Enter" && playAt(i)}
                >
                  <span className="queue-num">
                    {isCurrent && playing ? (
                      <span className="equalizer">
                        <span />
                        <span />
                        <span />
                      </span>
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span className="queue-art">
                    <Artwork art={track.art} alt="" size={14} />
                  </span>
                  <span className="queue-text">
                    <span className="queue-title">{track.title}</span>
                    <span className="queue-artist">{artistNames(track.artists)}</span>
                  </span>
                  <button
                    className="icon-btn"
                    style={{ width: 32, height: 32 }}
                    aria-label={`Remove ${track.title} from queue`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeFromQueue(i);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </>,
    document.body
  );
}
