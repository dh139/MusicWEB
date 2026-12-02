import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, HardDrive, Heart, Search, X } from "lucide-react";
import { musicApi } from "../lib/api";

export default function TopBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const timer = useRef(null);
  const formRef = useRef(null);

  const urlQuery = location.pathname === "/app/search" ? params.get("q") || "" : "";

  useEffect(() => {
    setQuery(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    function onPointerDown(event) {
      if (!formRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  function onChange(value) {
    setQuery(value);
    setOpen(true);
    if (timer.current) clearTimeout(timer.current);
    if (!value.trim()) {
      setSuggestions([]);
      return;
    }
    timer.current = setTimeout(() => {
      musicApi
        .suggest(value)
        .then((data) => setSuggestions(data.items || []))
        .catch(() => setSuggestions([]));
    }, 220);
  }

  function go(value) {
    const q = value.trim();
    setOpen(false);
    if (timer.current) clearTimeout(timer.current);
    if (!q) return;
    setQuery(q);
    navigate(`/app/search?q=${encodeURIComponent(q)}`);
    formRef.current?.querySelector("input")?.blur();
  }

  function submit(event) {
    event.preventDefault();
    go(query);
  }

  function clear() {
    setQuery("");
    setSuggestions([]);
    setOpen(false);
    if (location.pathname === "/app/search") navigate("/app/search");
    formRef.current?.querySelector("input")?.focus();
  }

  return (
    <header className="topbar">
      <div className="topbar-history">
        <button className="round-btn" onClick={() => navigate(-1)} aria-label="Go back">
          <ChevronLeft size={18} />
        </button>
        <button className="round-btn" onClick={() => navigate(1)} aria-label="Go forward">
          <ChevronRight size={18} />
        </button>
      </div>

      <form className="topbar-search" onSubmit={submit} role="search" ref={formRef}>
        <Search size={18} className="search-icon" />
        <input
          className="search-input"
          type="search"
          placeholder="Search songs, albums, artists"
          value={query}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
              e.currentTarget.blur();
            }
          }}
          aria-label="Search"
          aria-expanded={open && suggestions.length > 0}
          autoComplete="off"
        />
        {query ? (
          <button type="button" className="search-clear" onClick={clear} aria-label="Clear search">
            <X size={15} />
          </button>
        ) : null}

        {open && query.trim() && suggestions.length ? (
          <div className="suggest topbar-suggest" role="listbox" aria-label="Search suggestions">
            {suggestions.slice(0, 6).map((suggestion, i) => (
              <button
                key={`${suggestion}-${i}`}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(suggestion)}
              >
                <Search size={14} /> {suggestion}
              </button>
            ))}
          </div>
        ) : null}
      </form>

      <div className="topbar-right">
        <span className="device-pill desktop-only">
          <HardDrive size={13} /> On this device
        </span>
        <Link className="round-btn" to="/app/liked" aria-label="Liked songs" title="Liked songs">
          <Heart size={17} />
        </Link>
      </div>
    </header>
  );
}
