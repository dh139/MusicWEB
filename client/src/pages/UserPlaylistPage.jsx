import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ListMusic, Play, Shuffle, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../store/AuthContext";
import { useLibrary } from "../store/LibraryContext";
import { usePlayer } from "../store/PlayerContext";
import { formatTime, plural } from "../lib/format";
import { TrackRow } from "../components/TrackRow";
import { DetailHeader } from "../components/DetailHeader";
import { PageLoader } from "../components/ui";

export default function UserPlaylistPage() {
  const { id } = useParams();
  const { user, booting } = useAuth();
  const { deletePlaylist } = useLibrary();
  const { playQueue } = usePlayer();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const playlist = await api(`/library/playlists/${id}`);
      setData(playlist);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (booting) return;
    if (!user) {
      setLoading(false);
      setError("Sign in to open your playlist.");
      return;
    }
    load();
  }, [booting, user, load]);

  async function removeTrack(track) {
    try {
      await api(`/library/playlists/${id}/tracks/${track.id}`, { method: "DELETE" });
      setData((prev) => prev && { ...prev, tracks: prev.tracks.filter((t) => t.id !== track.id) });
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Delete this playlist? This cannot be undone.")) return;
    const ok = await deletePlaylist(id);
    if (ok) navigate("/app/library");
  }

  if (booting || loading) return <PageLoader />;

  if (error || !data) {
    return (
      <div className="page-inner">
        <div className="empty">
          <div className="empty-icon">
            <ListMusic size={24} />
          </div>
          <h3>Playlist unavailable</h3>
          <p>{error || "We couldn't open this playlist."}</p>
          {!user ? (
            <Link className="btn btn-accent" to="/login">
              Log in
            </Link>
          ) : (
            <Link className="btn btn-ghost" to="/app/library">
              Back to library
            </Link>
          )}
        </div>
      </div>
    );
  }

  const total = data.tracks?.reduce((sum, t) => sum + (t.durationSeconds || 0), 0) || 0;
  const art = data.tracks?.[0]?.art || null;

  return (
    <div className="page-inner">
      <DetailHeader
        art={art}
        eyebrow="Playlist · Yours"
        title={data.name}
        fallback={
          <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", color: "#3a3a48" }}>
            <ListMusic size={44} />
          </div>
        }
        meta={
          <>
            <b>{user?.name}</b>
            <span className="sep" />
            <span>{plural(data.tracks?.length || 0, "song")}</span>
            {total ? (
              <>
                <span className="sep" />
                <span>{formatTime(total)}</span>
              </>
            ) : null}
          </>
        }
        actions={
          <>
            <button
              className="play-btn"
              onClick={() => playQueue(data.tracks, 0, data.name)}
              disabled={!data.tracks?.length}
              aria-label="Play playlist"
            >
              <Play size={24} fill="currentColor" />
            </button>
            <button
              className="icon-btn"
              onClick={() => {
                if (!data.tracks?.length) return;
                playQueue([...data.tracks].sort(() => Math.random() - 0.5), 0, `${data.name} · Shuffled`);
              }}
              disabled={!data.tracks?.length}
              aria-label="Shuffle playlist"
              title="Shuffle"
            >
              <Shuffle size={19} />
            </button>
            <button className="btn btn-ghost btn-sm" onClick={handleDelete}>
              <Trash2 size={14} /> Delete
            </button>
          </>
        }
        description={data.description}
      />

      {data.tracks?.length ? (
        <>
          <div className="section-rule" />
          <div className="track-list">
            {data.tracks.map((track, i) => (
              <TrackRow
                key={`${track.id}-${i}`}
                track={track}
                index={i}
                list={data.tracks}
                contextLabel={data.name}
                onRemove={removeTrack}
              />
            ))}
          </div>
        </>
      ) : (
        <div className="empty">
          <div className="empty-icon">
            <ListMusic size={24} />
          </div>
          <h3>This playlist is empty</h3>
          <p>Find a song you love and use the “Add to playlist” menu to drop it in here.</p>
          <Link className="btn btn-accent" to="/app/search">
            <Play size={16} /> Find songs
          </Link>
        </div>
      )}
    </div>
  );
}
