import { Link } from "react-router-dom";
import { Heart, Play, Shuffle } from "lucide-react";
import { useAuth } from "../store/AuthContext";
import { useLibrary } from "../store/LibraryContext";
import { usePlayer } from "../store/PlayerContext";
import { formatTime, plural } from "../lib/format";
import { TrackRow } from "../components/TrackRow";
import { EmptyState } from "../components/ui";

function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function LikedSongs() {
  const { user } = useAuth();
  const { likes, loading, toggleLike } = useLibrary();
  const { playQueue } = usePlayer();

  const total = likes.reduce((sum, t) => sum + (t.durationSeconds || 0), 0);

  return (
    <div className="page-inner">
      <div className="detail-hero">
        <div
          className="detail-art"
          style={{
            display: "grid",
            placeItems: "center",
            background: "linear-gradient(145deg, #c4b5fd, #7c68d8 60%, #2a2342)",
            color: "#171026",
          }}
        >
          <Heart size={72} fill="currentColor" strokeWidth={0} />
        </div>
        <div className="detail-info">
          <span className="eyebrow">Playlist</span>
          <h1 className="detail-title">Liked Songs</h1>
          <div className="detail-meta">
            {user ? <b>{user.name}</b> : <b>This device</b>}
            <span className="sep" />
            <span>{plural(likes.length, "song")}</span>
            {total ? (
              <>
                <span className="sep" />
                <span>{formatTime(total)}</span>
              </>
            ) : null}
          </div>
          <div className="detail-actions">
            <button
              className="play-btn"
              onClick={() => playQueue(likes, 0, "Liked Songs")}
              disabled={!likes.length}
              aria-label="Play liked songs"
            >
              <Play size={22} fill="currentColor" />
            </button>
            <button
              className="icon-btn"
              onClick={() => {
                if (!likes.length) return;
                const copy = shuffled(likes);
                playQueue(copy, 0, "Liked Songs · Shuffled");
              }}
              disabled={!likes.length}
              aria-label="Shuffle liked songs"
              title="Shuffle"
            >
              <Shuffle size={19} />
            </button>
            {!user ? (
              <Link className="btn btn-ghost btn-sm" to="/signup">
                Sign in to sync
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      {!user ? (
        <p className="muted" style={{ fontSize: 12.5, marginBottom: 20 }}>
          You're listening as a guest. Likes are stored on this device only.
        </p>
      ) : null}

      {loading && !likes.length ? (
        <div className="loading-line" />
      ) : likes.length ? (
        <div className="track-list">
          {likes.map((track, i) => (
            <TrackRow
              key={track.id}
              track={track}
              index={i}
              list={likes}
              contextLabel="Liked Songs"
              removeLabel="Remove from Liked Songs"
              showAlbum={false}
              onRemove={(t) => toggleLike(t)}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Heart size={26} />}
          title="Songs you like live here"
          description="Tap the heart on any song to save it. Build the collection that sounds like you."
          action={
            <Link className="btn btn-accent" to="/app/search">
              <Play size={16} fill="currentColor" /> Find songs to like
            </Link>
          }
        />
      )}
    </div>
  );
}
