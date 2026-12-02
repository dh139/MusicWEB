import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Compass,
  Heart,
  Home,
  ListMusic,
  LogIn,
  LogOut,
  Plus,
  Search,
  Settings2,
} from "lucide-react";
import { useAuth } from "../store/AuthContext";
import { useLibrary } from "../store/LibraryContext";
import { initials, plural } from "../lib/format";
import { Artwork, EmptyState } from "./ui";
import { CreatePlaylistDialog } from "./Dialogs";

const navItem = ({ isActive }) => (isActive ? "nav-link active" : "nav-link");

export default function Sidebar() {
  const { user, logout } = useAuth();
  const { playlists, likes } = useLibrary();
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  return (
    <>
      <aside className="sidebar">
        <div className="side-card">
          <Link to="/" className="brand">
            <span className="brand-mark" />
            RASA
            <span className="brand-sub">beta</span>
          </Link>

          <nav className="sidebar-nav" aria-label="Main">
            <div className="nav">
              <NavLink to="/app" end className={navItem}>
                <Home /> Home
              </NavLink>
              <NavLink to="/app/search" className={navItem}>
                <Search /> Search
              </NavLink>
              <NavLink to="/app/explore" className={navItem}>
                <Compass /> Explore
              </NavLink>
            </div>

            <div className="nav-group">
              <Link to="/app/library" style={{ color: "inherit" }}>
                Your library
              </Link>
              <button aria-label="Create playlist" onClick={() => setCreating(true)}>
                <Plus size={17} />
              </button>
            </div>

            <div className="side-playlists">
              <NavLink to="/app/liked" className="side-playlist">
                <span className="pick-art" style={{ display: "grid", placeItems: "center" }}>
                  <Heart size={15} />
                </span>
                <span className="side-playlist-text">
                  <b>Liked Songs</b>
                  <span>{plural(likes.length, "song")}</span>
                </span>
              </NavLink>

              {playlists.map((playlist) => (
                <Link className="side-playlist" key={playlist.id} to={`/app/playlist/${playlist.id}`}>
                  {playlist.art ? (
                    <Artwork art={playlist.art} alt="" size={14} />
                  ) : (
                    <span className="art-placeholder">
                      <ListMusic size={15} />
                    </span>
                  )}
                  <span className="side-playlist-text">
                    <b>{playlist.name}</b>
                    <span>{plural(playlist.trackCount || 0, "song")}</span>
                  </span>
                </Link>
              ))}

              {!user && playlists.length === 0 ? (
                <p style={{ padding: "8px 12px", fontSize: 12.5, color: "var(--muted)", lineHeight: 1.5 }}>
                  Sign in to create playlists and save the songs you love.
                </p>
              ) : null}
            </div>
          </nav>
        </div>

        <div className="side-card sidebar-foot">
          {user ? (
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <Link className="sidebar-user" to="/app/library" style={{ flex: 1, minWidth: 0 }}>
                <span className="avatar">{initials(user.name)}</span>
                <span className="sidebar-user-text">
                  <b>{user.name}</b>
                  <span>Free account</span>
                </span>
              </Link>
              <button
                className="icon-btn"
                aria-label="Log out"
                title="Log out"
                onClick={() => {
                  logout();
                  navigate("/");
                }}
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              <Link className="btn btn-accent btn-sm btn-block" to="/signup">
                Create free account
              </Link>
              <Link className="btn btn-ghost btn-sm btn-block" to="/login">
                <LogIn size={16} /> Log in
              </Link>
            </div>
          )}
        </div>
      </aside>

      {creating ? (
        <CreatePlaylistDialog
          onClose={() => setCreating(false)}
          onCreated={(playlist) => navigate(`/app/playlist/${playlist.id}`)}
        />
      ) : null}
    </>
  );
}
