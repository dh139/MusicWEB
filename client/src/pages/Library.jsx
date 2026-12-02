import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Clock3, Heart, ListMusic, Music4, Plus, Sparkles, User } from "lucide-react";
import { useAuth } from "../store/AuthContext";
import { useLibrary } from "../store/LibraryContext";
import { usePlayer } from "../store/PlayerContext";
import { initials, plural } from "../lib/format";
import { TrackRow } from "../components/TrackRow";
import { Artwork, EmptyState, TrackSkeletonRows } from "../components/ui";
import { CreatePlaylistDialog } from "../components/Dialogs";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "playlists", label: "Playlists" },
  { key: "songs", label: "Songs" },
];

export default function Library() {
  const { user } = useAuth();
  const { likes, playlists, recent, loading } = useLibrary();
  const { playQueue } = usePlayer();
  const [filter, setFilter] = useState("all");
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  const totalDuration = likes.reduce((sum, t) => sum + (t.durationSeconds || 0), 0);

  return (
    <div className="page-inner">
      <div className="page-head">
        <div>
          <span className="eyebrow">Collection</span>
          <h1 className="page-title" style={{ marginTop: 6 }}>
            Your library
          </h1>
          <p className="page-sub">
            {user ? `Signed in as ${user.email}` : "Saved on this device — sign in to sync everywhere."}
          </p>
        </div>
        {user ? (
          <button className="btn btn-accent btn-sm" onClick={() => setCreating(true)}>
            <Plus size={16} /> New playlist
          </button>
        ) : (
          <Link className="btn btn-accent btn-sm" to="/signup">
            <User size={15} /> Sign in to sync
          </Link>
        )}
      </div>

      <div className="filter-row">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            className={`chip ${filter === f.key ? "active" : ""}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filter !== "songs" ? (
        <div className="library-head">
          <h2>Playlists</h2>
          <span className="eyebrow">{plural(playlists.length + 1, "collection")}</span>
        </div>
      ) : null}

      {filter !== "songs" ? (
        <div className="library-grid">
          <Link className="library-card" to="/app/liked">
            <span className="library-art liked">
              <Heart size={22} fill="currentColor" />
            </span>
            <span className="library-text">
              <b>Liked Songs</b>
              <span>
                {plural(likes.length, "song")} · {Math.round(totalDuration / 60)} min
              </span>
            </span>
          </Link>

          {playlists.map((playlist) => (
            <Link className="library-card" key={playlist.id} to={`/app/playlist/${playlist.id}`}>
              <span className="library-art">
                {playlist.art ? <Artwork art={playlist.art} alt="" size={18} /> : <ListMusic size={20} />}
              </span>
              <span className="library-text">
                <b>{playlist.name}</b>
                <span>{plural(playlist.trackCount || 0, "song")}</span>
              </span>
            </Link>
          ))}

          {user ? (
            <button
              className="library-card"
              onClick={() => setCreating(true)}
              style={{ borderStyle: "dashed", background: "transparent" }}
            >
              <span className="library-art" style={{ background: "rgba(255,255,255,0.04)" }}>
                <Plus size={20} />
              </span>
              <span className="library-text">
                <b>Create a playlist</b>
                <span>Start from scratch</span>
              </span>
            </button>
          ) : null}
        </div>
      ) : null}

      {filter === "playlists" && playlists.length === 0 ? (
        <div className="empty" style={{ paddingTop: 40 }}>
          <div className="empty-icon">
            <ListMusic size={24} />
          </div>
          <h3>No playlists yet</h3>
          <p>{user ? "Your own playlists will live here." : "Sign in to build playlists of your own."}</p>
          {user ? (
            <button className="btn btn-accent" onClick={() => setCreating(true)}>
              Create your first playlist
            </button>
          ) : (
            <Link className="btn btn-accent" to="/signup">
              Create a free account
            </Link>
          )}
        </div>
      ) : null}

      {filter !== "playlists" ? (
        <>
          <div className="shelf-head" style={{ marginTop: 40 }}>
            <h2 className="shelf-title" style={{ fontSize: 20 }}>
              Recently played
            </h2>
            {recent.length ? (
              <button className="shelf-link" onClick={() => playQueue(recent, 0, "Recently played")}>
                <Sparkles size={13} /> Play all
              </button>
            ) : null}
          </div>

          {loading && !recent.length ? (
            <TrackSkeletonRows count={5} />
          ) : recent.length ? (
            <div className="track-list">
              {recent.slice(0, 12).map((track, i) => (
                <TrackRow key={`${track.id}-${i}`} track={track} index={i} list={recent} contextLabel="Recently played" showAlbum={false} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Clock3 size={24} />}
              title="No listening history yet"
              description="Songs you play will show up here, ready to pick up where you left off."
              action={
                <Link className="btn btn-ghost" to="/app">
                  <Music4 size={16} /> Find something to play
                </Link>
              }
            />
          )}
        </>
      ) : null}

      {creating ? (
        <CreatePlaylistDialog
          onClose={() => setCreating(false)}
          onCreated={(playlist) => navigate(`/app/playlist/${playlist.id}`)}
        />
      ) : null}
    </div>
  );
}
