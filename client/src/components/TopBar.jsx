import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Heart, Library, LogOut, Search, User } from "lucide-react";
import { useAuth } from "../store/AuthContext";
import { initials } from "../lib/format";

export default function TopBar({ scrolled = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [menuOpen]);

  function submit(e) {
    e.preventDefault();
    const q = query.trim();
    if (q) navigate(`/app/search?q=${encodeURIComponent(q)}`);
  }

  return (
    <header className={`topbar ${scrolled ? "scrolled" : ""}`}>
      <div className="topbar-history">
        <button className="round-btn" onClick={() => navigate(-1)} aria-label="Go back">
          <ChevronLeft size={18} />
        </button>
        <button className="round-btn" onClick={() => navigate(1)} aria-label="Go forward">
          <ChevronRight size={18} />
        </button>
      </div>

      <form className="topbar-search" onSubmit={submit} role="search">
        <Search size={18} className="search-icon" />
        <input
          className="search-input"
          type="search"
          placeholder="Search songs, albums, artists"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search"
        />
      </form>

      <div className="topbar-right">
        {user ? (
          <div style={{ position: "relative" }} ref={menuRef}>
            <button className="user-chip" onClick={() => setMenuOpen((v) => !v)} aria-haspopup="menu">
              <span className="avatar">{initials(user.name)}</span>
              <span className="desktop-only">{user.name.split(" ")[0]}</span>
            </button>
            {menuOpen ? (
              <div className="dropdown" role="menu">
                <div className="dropdown-label">Signed in as {user.email}</div>
                <Link to="/app/library" onClick={() => setMenuOpen(false)}>
                  <Library size={16} /> Your library
                </Link>
                <Link to="/app/liked" onClick={() => setMenuOpen(false)}>
                  <Heart size={16} /> Liked songs
                </Link>
                <button
                  onClick={() => {
                    logout();
                    setMenuOpen(false);
                    navigate("/");
                  }}
                >
                  <LogOut size={16} /> Log out
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <>
            <span className="topbar-guest-note desktop-only">Listening as a guest</span>
            <Link className="btn btn-ghost btn-sm" to="/login">
              Log in
            </Link>
            <Link className="btn btn-accent btn-sm desktop-only" to="/signup">
              Sign up free
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
