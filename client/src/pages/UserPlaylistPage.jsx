import { Link, useNavigate, useParams } from "react-router-dom";
import { ListMusic, Play, Shuffle, Trash2 } from "lucide-react";
import { useLibrary } from "../store/LibraryContext";
import { usePlayer } from "../store/PlayerContext";
import { formatTime, plural } from "../lib/format";
import { TrackRow } from "../components/TrackRow";
import { DetailHeader } from "../components/DetailHeader";

export default function UserPlaylistPage() {
  const { id } = useParams();
  const { playlists, deletePlaylist, removeTrackFromPlaylist } = useLibrary();
  const { playQueue } = usePlayer();
  const navigate = useNavigate();

  const playlist = playlists.find((item) => item.id === id);

  if (!playlist) {
    return (
      <div className="page-inner">
        <div className="empty">
          <div className="empty-icon">
            <ListMusic size={24} />
          </div>
          <h3>Playlist unavailable</h3>
          <p>This playlist isn't stored in this browser.</p>
          <Link className="btn btn-ghost" to="/app/library">
            Back to library
          </Link>
        </div>
      </div>
    );
  }

  const tracks = playlist.tracks || [];
  const total = tracks.reduce((sum, track) => sum + (track.durationSeconds || 0), 0);

  function handleDelete() {
    if (!window.confirm("Delete this playlist? This cannot be undone.")) return;
    deletePlaylist(playlist.id);
    navigate("/app/library");
  }

  return (
    <div className="page-inner">
      <DetailHeader
        art={playlist.art || tracks[0]?.art || null}
        eyebrow="Playlist · Yours"
        title={playlist.name}
        fallback={
          <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", color: "#3a3a48" }}>
            <ListMusic size={44} />
          </div>
        }
        meta={
          <>
            <b>This device</b>
            <span className="sep" />
            <span>{plural(tracks.length, "song")}</span>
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
              onClick={() => playQueue(tracks, 0, playlist.name)}
              disabled={!tracks.length}
              aria-label="Play playlist"
            >
              <Play size={24} fill="currentColor" />
            </button>
            <button
              className="icon-btn"
              onClick={() => {
                if (!tracks.length) return;
                playQueue([...tracks].sort(() => Math.random() - 0.5), 0, `${playlist.name} · Shuffled`);
              }}
              disabled={!tracks.length}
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
        description={playlist.description}
      />

      {tracks.length ? (
        <>
          <div className="section-rule" />
          <div className="track-list">
            {tracks.map((track, i) => (
              <TrackRow
                key={`${track.id}-${i}`}
                track={track}
                index={i}
                list={tracks}
                contextLabel={playlist.name}
                onRemove={(item) => removeTrackFromPlaylist(playlist.id, item.id)}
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
