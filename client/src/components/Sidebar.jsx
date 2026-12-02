import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Compass, HardDrive, Heart, Home, ListMusic, Plus, Search } from "lucide-react";
import { useLibrary } from "../store/LibraryContext";
import { plural } from "../lib/format";
import { Artwork } from "./ui";
import { CreatePlaylistDialog } from "./Dialogs";

const navItem = ({ isActive }) => (isActive ? "nav-link active" : "nav-link");

export default function Sidebar() {
  const { playlists, likes } = useLibrary();
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  return (
    <>
      <aside className="sidebar">
        <div className="side-card">
          <Link to="/app" className="brand">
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

              {playlists.length === 0 ? (
                <button className="side-empty" onClick={() => setCreating(true)}>
                  <Plus size={14} />
                  Build your first playlist
                </button>
              ) : null}
            </div>
          </nav>
        </div>

        <div className="side-card sidebar-foot">
          <div className="device-card">
            <span className="device-icon">
              <HardDrive size={16} />
            </span>
            <span className="device-text">
              <b>On this device</b>
              <span>Likes &amp; playlists save locally</span>
            </span>
          </div>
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
