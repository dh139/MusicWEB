import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, ChevronRight, Search as SearchIcon, Sparkles } from "lucide-react";
import { musicApi } from "../lib/api";
import { usePlayer } from "../store/PlayerContext";
import { usePlayItem } from "../store/usePlayItem";
import { artistNames, plural } from "../lib/format";
import { TrackRow } from "../components/TrackRow";
import { Artwork, EmptyState, TrackSkeletonRows } from "../components/ui";
import { itemHref } from "../components/MediaCard";

const FILTERS = [
  { key: "", label: "All" },
  { key: "songs", label: "Songs" },
  { key: "albums", label: "Albums" },
  { key: "artists", label: "Artists" },
  { key: "playlists", label: "Playlists" },
];

const BROWSE = [
  "Bollywood hits",
  "Punjabi pop",
  "Lo-fi study",
  "Romantic Hindi",
  "Workout",
  "Indie India",
  "A. R. Rahman",
  "Arijit Singh",
  "90s nostalgia",
  "Party anthems",
  "Tamil hits",
  "Chill evening",
];

function ResultRow({ item }) {
  const playItem = usePlayItem();
  const { current, playing, toggle } = usePlayer();
  const isCurrent = current?.id === item.id;
  const href = itemHref(item);

  const inner = (
    <>
      <span className={`result-art ${item.kind === "artist" ? "round" : ""}`}>
        <Artwork art={item.art} alt="" size={18} />
      </span>
      <span className="result-text">
        <span className="result-title">{item.title}</span>
        <span className="result-sub">{item.subtitle || artistNames(item.artists) || "—"}</span>
      </span>
      <span className="result-kind">{item.kind}</span>
      <button
        className="icon-btn"
        aria-label={`Play ${item.title}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isCurrent) toggle();
          else playItem(item);
        }}
      >
        {isCurrent && playing ? <span className="equalizer"><span /><span /><span /></span> : <ChevronRight size={18} />}
      </button>
    </>
  );

  if (href) {
    return (
      <Link className="result-row" to={href}>
        {inner}
      </Link>
    );
  }
  return <div className="result-row">{inner}</div>;
}

export default function Search() {
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [moods, setMoods] = useState([]);

  function commitQuery(value) {
    const trimmed = value.trim();
    if (trimmed) setParams({ q: trimmed });
    else setParams({});
  }

  useEffect(() => {
    const q = (params.get("q") || "").trim();
    if (!q) {
      setResults([]);
      return;
    }
    let alive = true;
    setLoading(true);
    setError("");
    musicApi
      .search(q, filter, 30)
      .then((data) => alive && setResults(data.items || []))
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [params, filter]);

  useEffect(() => {
    musicApi
      .moods()
      .then((data) => {
        const all = (data.categories || []).flatMap((c) => c.items || []);
        setMoods(all.slice(0, 18));
      })
      .catch(() => {});
  }, []);

  const q = (params.get("q") || "").trim();
  const tracks = useMemo(() => results.filter((i) => i.kind === "track"), [results]);
  const others = useMemo(() => results.filter((i) => i.kind !== "track"), [results]);

  return (
    <div className="page-inner">
      {!q ? (
        <>
          <div className="page-head" style={{ marginTop: 8 }}>
            <div>
              <h1 className="page-title">Browse everything</h1>
              <p className="page-sub">Start with a mood, a language or an artist you already love.</p>
            </div>
          </div>

          <div className="genre-grid">
            {BROWSE.map((label) => (
              <button className="genre-tile" key={label} onClick={() => commitQuery(label)}>
                <span>{label}</span>
                <small>Explore</small>
              </button>
            ))}
          </div>

          {moods.length ? (
            <>
              <div className="shelf-head" style={{ marginTop: 40 }}>
                <h2 className="shelf-title" style={{ fontSize: 20 }}>
                  Moods &amp; moments
                </h2>
                <span className="eyebrow">From YouTube Music</span>
              </div>
              <div className="chip-row">
                {moods.map((mood) => (
                  <button key={mood.params} className="chip" onClick={() => commitQuery(mood.title)}>
                    <Sparkles size={13} /> {mood.title}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </>
      ) : (
        <>
          <div className="search-meta">
            <div>
              <span className="eyebrow">Search</span>
              <h1 className="page-title">Results for “{q}”</h1>
            </div>
            <div className="filter-tabs">
              {FILTERS.map((f) => (
                <button
                  key={f.key || "all"}
                  className={`chip ${filter === f.key ? "active" : ""}`}
                  onClick={() => setFilter(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <TrackSkeletonRows count={8} />
          ) : error ? (
            <div className="form-error">{error}</div>
          ) : results.length === 0 ? (
            <EmptyState
              icon={<SearchIcon size={26} />}
              title={`No results for “${q}”`}
              description="Check the spelling, or try a different artist, song or album name."
            />
          ) : (
            <>
              {tracks.length ? (
                <>
                  <div className="shelf-head" style={{ marginTop: 8 }}>
                    <h2 className="shelf-title" style={{ fontSize: 20 }}>
                      Songs
                    </h2>
                    <span className="eyebrow">{plural(tracks.length, "result")}</span>
                  </div>
                  <div className="track-list">
                    {tracks.map((track, i) => (
                      <TrackRow key={`${track.id}-${i}`} track={track} index={i} list={tracks} contextLabel={`Search · ${q}`} />
                    ))}
                  </div>
                </>
              ) : null}

              {others.length ? (
                <>
                  <div className="shelf-head" style={{ marginTop: 40 }}>
                    <h2 className="shelf-title" style={{ fontSize: 20 }}>
                      {filter === "albums"
                        ? "Albums"
                        : filter === "artists"
                          ? "Artists"
                          : filter === "playlists"
                            ? "Playlists"
                            : "Albums, artists & playlists"}
                    </h2>
                  </div>
                  <div>
                    {others.map((item, i) => (
                      <ResultRow key={`${item.id}-${i}`} item={item} />
                    ))}
                  </div>
                </>
              ) : null}
            </>
          )}

          {!loading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: "40px 0 8px" }}>
              <Link
                className="link-arrow"
                to={`https://music.youtube.com/search?q=${encodeURIComponent(q)}`}
                target="_blank"
                rel="noreferrer"
              >
                Open full results on YouTube Music <ArrowUpRight size={14} />
              </Link>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
