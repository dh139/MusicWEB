import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Mic2, AlertCircle } from "lucide-react";
import { musicApi } from "../lib/api";

export function LyricsDialog({ track, onClose }) {
  const [lyrics, setLyrics] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    (async () => {
      try {
        const up = await musicApi.upnext(track.id, 1);
        if (!up.lyricsId) throw new Error("No lyrics available for this track.");
        const data = await musicApi.lyrics(up.lyricsId);
        if (alive) setLyrics(data.lyrics || "");
      } catch (err) {
        if (alive) setError(err.message || "Lyrics are unavailable right now.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [track.id]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal lyrics-modal" role="dialog" aria-modal="true" aria-label="Lyrics" style={{ maxWidth: 540 }}>
        <div className="modal-head">
          <div>
            <h3>Lyrics</h3>
            <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>
              {track.title}
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close lyrics">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body" style={{ maxHeight: "62vh" }}>
          {loading ? (
            <div style={{ padding: 12 }}>
              {Array.from({ length: 7 }).map((_, i) => (
                <div
                  key={i}
                  className="skeleton sk-line"
                  style={{ width: `${50 + ((i * 23) % 45)}%`, marginBottom: 12 }}
                />
              ))}
            </div>
          ) : error ? (
            <div className="empty" style={{ padding: "32px 16px" }}>
              <div className="empty-icon">
                <AlertCircle size={22} />
              </div>
              <h3 style={{ fontSize: 17 }}>Lyrics unavailable</h3>
              <p>{error}</p>
            </div>
          ) : (
            <div
              style={{
                whiteSpace: "pre-wrap",
                lineHeight: 1.9,
                fontSize: 15,
                padding: "4px 12px 24px",
                color: "var(--text)",
              }}
            >
              {lyrics}
            </div>
          )}
        </div>
        <div className="modal-foot">
          <div className="muted" style={{ fontSize: 11.5, display: "flex", alignItems: "center", gap: 6 }}>
            <Mic2 size={13} /> Lyrics provided by YouTube Music
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
