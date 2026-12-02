import { useEffect, useState } from "react";
import { Compass, Flame, Loader2, Play, Sparkles } from "lucide-react";
import { musicApi } from "../lib/api";
import { usePlayer } from "../store/PlayerContext";
import { Shelf, MediaCard } from "../components/MediaCard";
import { CardSkeletonRow } from "../components/ui";
import { cx } from "../lib/format";

export default function Explore() {
  const [moods, setMoods] = useState([]);
  const [charts, setCharts] = useState([]);
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [moodItems, setMoodItems] = useState([]);
  const [moodLoading, setMoodLoading] = useState(false);
  const [error, setError] = useState("");
  const { playQueue } = usePlayer();

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.allSettled([musicApi.moods(), musicApi.charts("IN"), musicApi.explore()])
      .then(([moodRes, chartRes, exploreRes]) => {
        if (!alive) return;
        if (moodRes.status === "fulfilled") setMoods(moodRes.value.categories || []);
        if (chartRes.status === "fulfilled") setCharts(chartRes.value.sections || []);
        if (exploreRes.status === "fulfilled") setSections(exploreRes.value.sections || []);
        if ([moodRes, chartRes, exploreRes].every((r) => r.status === "rejected")) {
          setError("Couldn't load explore right now.");
        }
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  async function openMood(mood) {
    setSelected(mood);
    setMoodLoading(true);
    setMoodItems([]);
    try {
      const data = await musicApi.mood(mood.params);
      setMoodItems(data.items || []);
    } catch {
      setMoodItems([]);
    } finally {
      setMoodLoading(false);
    }
  }

  const allCategories = moods.flatMap((category) =>
    (category.items || []).map((item) => ({ ...item, category: category.title }))
  );

  return (
    <div className="page-inner">
      <div className="page-head">
        <div>
          <span className="eyebrow">Discover</span>
          <h1 className="page-title" style={{ marginTop: 6 }}>
            Explore
          </h1>
          <p className="page-sub">Charts, moods and new releases — picked from what India is playing.</p>
        </div>
        <span className="badge badge-accent">
          <Flame size={12} /> Live charts
        </span>
      </div>

      {error ? <div className="form-error">{error}</div> : null}

      {allCategories.length ? (
        <section className="shelf">
          <div className="shelf-head">
            <h2 className="shelf-title" style={{ fontSize: 20 }}>
              Browse by mood & genre
            </h2>
          </div>
          <div className="chip-row">
            {allCategories.slice(0, 24).map((item) => (
              <button
                key={item.params}
                className={cx("chip", selected?.params === item.params && "active")}
                onClick={() => openMood(item)}
              >
                {item.title}
              </button>
            ))}
          </div>

          {selected ? (
            <div style={{ marginTop: 24 }}>
              <div className="shelf-head">
                <h3 style={{ fontSize: 17 }}>
                  <Sparkles size={15} style={{ verticalAlign: "-2px", marginRight: 6 }} />
                  {selected.title} playlists
                </h3>
                <button className="shelf-link" onClick={() => setSelected(null)}>
                  Close
                </button>
              </div>
              {moodLoading ? (
                <CardSkeletonRow count={5} />
              ) : moodItems.length ? (
                <div className="shelf-scroll">
                  {moodItems.map((item) => (
                    <MediaCard key={item.id} item={item} />
                  ))}
                </div>
              ) : (
                <p className="muted" style={{ fontSize: 13.5 }}>
                  No playlists found for this mood.
                </p>
              )}
            </div>
          ) : null}
        </section>
      ) : null}

      {loading ? (
        <>
          <div className="skeleton sk-line" style={{ width: 200, height: 22, marginBottom: 20 }} />
          <CardSkeletonRow count={6} />
        </>
      ) : null}

      {charts.map((section) => (
        <Shelf
          key={`chart-${section.title}`}
          title={section.title}
          action={
            <span className="badge">
              <Flame size={11} /> India
            </span>
          }
        >
          {section.items.map((item) => (
            <MediaCard key={`chart-${item.id}-${item.title}`} item={item} />
          ))}
        </Shelf>
      ))}

      {sections.map((section) => (
        <Shelf
          key={`explore-${section.title}`}
          title={section.title}
          action={
            section.items?.[0]?.kind === "track" ? (
              <button
                className="shelf-link"
                onClick={() => playQueue(section.items, 0, section.title)}
              >
                <Play size={12} fill="currentColor" /> Play all
              </button>
            ) : null
          }
        >
          {section.items.map((item) => (
            <MediaCard key={`explore-${item.id}-${item.title}`} item={item} />
          ))}
        </Shelf>
      ))}

      {!loading && !error && !charts.length && !sections.length ? (
        <div className="empty">
          <div className="empty-icon">
            <Compass size={24} />
          </div>
          <h3>Explore is taking a break</h3>
          <p>Try refreshing in a moment.</p>
        </div>
      ) : null}

      {loading ? (
        <div style={{ display: "grid", placeItems: "center", padding: 24, color: "var(--muted)" }}>
          <Loader2 size={18} className="spin" />
        </div>
      ) : null}
    </div>
  );
}
