import { useEffect, useRef, useState } from "react";
import { X, Plus, ListMusic } from "lucide-react";
import { createPortal } from "react-dom";
import { useLibrary } from "../store/LibraryContext";
import { useAuth } from "../store/AuthContext";
import { plural } from "../lib/format";
import { Artwork } from "./ui";

export function AddToPlaylistDialog({ track, onClose }) {
  const { playlists, addTrackToPlaylist, createPlaylist } = useLibrary();
  const { isAuthed } = useAuth();
  const [creating, setCreating] = useState(playlists.length === 0);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (creating) inputRef.current?.focus();
  }, [creating]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      const playlist = await createPlaylist(name);
      if (playlist) {
        await addTrackToPlaylist(playlist.id, track);
        onClose();
      }
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Add to playlist">
        <div className="modal-head">
          <h3>Add to playlist</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-track">
            <Artwork art={track?.art} alt={track?.title} />
            <div style={{ minWidth: 0 }}>
              <div className="track-title">{track?.title}</div>
              <div className="track-artist">{track?.artists?.map((a) => a.name).join(", ")}</div>
            </div>
          </div>

          {!isAuthed ? (
            <p className="muted" style={{ padding: "8px 4px", fontSize: 13.5 }}>
              Sign in to create playlists and keep your collection in sync.
            </p>
          ) : (
            <>
              {playlists.map((playlist) => (
                <button
                  key={playlist.id}
                  className="playlist-option"
                  onClick={async () => {
                    const ok = await addTrackToPlaylist(playlist.id, track);
                    if (ok) onClose();
                  }}
                >
                  <span className="pick-art">
                    {playlist.art ? (
                      <Artwork art={playlist.art} alt="" size={16} />
                    ) : (
                      <ListMusic size={18} />
                    )}
                  </span>
                  <span>
                    {playlist.name}
                    <small>{plural(playlist.trackCount || 0, "song")}</small>
                  </span>
                </button>
              ))}

              {!creating ? (
                <button className="playlist-option" onClick={() => setCreating(true)}>
                  <span className="pick-art">
                    <Plus size={18} />
                  </span>
                  <span>New playlist</span>
                </button>
              ) : (
                <form onSubmit={handleCreate} style={{ padding: "8px 4px" }}>
                  <input
                    ref={inputRef}
                    className="input"
                    placeholder="Playlist name"
                    value={name}
                    maxLength={80}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                    <button type="submit" className="btn btn-accent btn-sm" disabled={busy}>
                      {busy ? "Creating…" : "Create & add"}
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCreating(false)}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export function CreatePlaylistDialog({ onClose, onCreated }) {
  const { createPlaylist } = useLibrary();
  const { isAuthed } = useAuth();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const playlist = await createPlaylist(name, description);
      if (playlist) {
        onCreated?.(playlist);
        onClose();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={submit} role="dialog" aria-modal="true" aria-label="Create playlist">
        <div className="modal-head">
          <h3>Create playlist</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          {!isAuthed ? (
            <p className="muted" style={{ padding: "0 8px 12px", fontSize: 13.5 }}>
              Sign in to create playlists.
            </p>
          ) : (
            <>
              {error ? <div className="form-error">{error}</div> : null}
              <div className="field">
                <label htmlFor="playlist-name">Name</label>
                <input
                  id="playlist-name"
                  className="input"
                  autoFocus
                  maxLength={80}
                  placeholder="Late night drives"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="playlist-desc">Description (optional)</label>
                <input
                  id="playlist-desc"
                  className="input"
                  maxLength={300}
                  placeholder="What is this playlist for?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </>
          )}
        </div>
        <div className="modal-foot">
          <button className="btn btn-accent btn-block" type="submit" disabled={busy || !isAuthed}>
            {busy ? "Creating…" : "Create playlist"}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
