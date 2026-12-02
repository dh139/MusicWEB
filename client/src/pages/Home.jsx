import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, History, Pause, Play, Sparkles } from "lucide-react";
import { musicApi } from "../lib/api";
import { useAuth } from "../store/AuthContext";
import { useLibrary } from "../store/LibraryContext";
import { usePlayer } from "../store/PlayerContext";
import { greeting } from "../lib/format";
import { MediaCard, Shelf } from "../components/MediaCard";
import { Artwork, CardSkeletonRow } from "../components/ui";

export default function Home() {
  const { user } = useAuth();
  const { recent } = useLibrary();
  const { playQueue, current, playing, toggle } = usePlayer();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    musicApi
      .home()
      .then((d) => alive && setData(d))
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const listenNow = data?.listenNow?.length ? data.listenNow : [];
  const listenIds = new Set(listenNow.map((t) => t.id));
  const sections = (data?.sections || []).filter(
    (section) =>
      section.items?.length && !section.items.slice(0, 3).every((item) => listenIds.has(item.id))
  );
  const firstName = user?.name?.split(" ")[0];

  return (
    <div className="page-inner">
      <div className="greeting">
        <div>
          <h1>
            {greeting()}
            {firstName ? `, ${firstName}` : ""}
          </h1>
          <p>{loading ? "Tuning into what's happening right now…" : "Here's what's moving today. Press play and drift."}</p>
        </div>
        <Link className="btn btn-ghost btn-sm" to="/app/explore">
          <Sparkles size={15} /> Explore something new
        </Link>
      </div>

      {error ? (
        <div className="form-error" role="alert">
          {error} — make sure the music service is running on port 8000.
        </div>
      ) : null}

      {!error && listenNow.length ? (
        <>
          <div className="shelf-head" style={{ marginBottom: 12 }}>
            <h2 className="shelf-title" style={{ fontSize: 18 }}>
              Listen now
            </h2>
            <span className="eyebrow">Quick picks</span>
          </div>
          <div className="mix-grid">
            {listenNow.slice(0, 8).map((track, i) => {
              const isCurrent = current?.id === track.id;
              return (
                <div
                  className="mix-card"
                  key={`${track.id}-${i}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => (isCurrent ? toggle() : playQueue(listenNow, i, "Listen now"))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") isCurrent ? toggle() : playQueue(listenNow, i, "Listen now");
                  }}
                >
                  <span className="mix-art">
                    <Artwork art={track.art} alt="" size={18} />
                  </span>
                  <span className="mix-title">{track.title}</span>
                  <span className="mix-play" aria-hidden="true">
                    {isCurrent && playing ? (
                      <Pause size={16} fill="currentColor" />
                    ) : (
                      <Play size={16} fill="currentColor" />
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      ) : null}

      {recent.length ? (
        <Shelf
          title="Jump back in"
          action={
            <Link className="shelf-link" to="/app/library">
              <History size={14} /> Recently played
            </Link>
          }
        >
          {recent.slice(0, 10).map((track, i) => (
            <MediaCard key={`${track.id}-${i}`} item={{ ...track, kind: "track" }} list={recent} />
          ))}
        </Shelf>
      ) : null}

      {loading
        ? Array.from({ length: 2 }).map((_, i) => (
            <section className="shelf" key={i}>
              <div className="skeleton sk-line" style={{ width: 180, height: 20, marginBottom: 20 }} />
              <CardSkeletonRow />
            </section>
          ))
        : sections.slice(0, 7).map((section) => (
            <Shelf key={section.title} title={section.title}>
              {section.items.slice(0, 14).map((item, i) => (
                <MediaCard key={`${item.id}-${i}`} item={item} />
              ))}
            </Shelf>
          ))}

      {!loading && !sections.length && !error ? (
        <div className="empty">
          <div className="empty-icon">
            <Play size={24} />
          </div>
          <h3>Nothing queued up yet</h3>
          <p>Search for a song or explore a mood to get started.</p>
          <Link className="btn btn-accent" to="/app/search">
            <Play size={16} fill="currentColor" /> Find something to play
          </Link>
        </div>
      ) : null}

      {sections.length ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "8px 0 24px" }}>
          <Link className="link-arrow" to="/app/explore">
            Keep exploring <ArrowRight size={14} />
          </Link>
        </div>
      ) : null}
    </div>
  );
}
