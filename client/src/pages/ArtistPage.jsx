import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BadgeCheck, Play, Shuffle, User } from "lucide-react";
import { musicApi } from "../lib/api";
import { usePlayer } from "../store/PlayerContext";
import { TrackRow } from "../components/TrackRow";
import { DetailHeader } from "../components/DetailHeader";
import { MediaCard, Shelf } from "../components/MediaCard";
import { PageLoader } from "../components/ui";

export default function ArtistPage() {
  const { id } = useParams();
  const { playQueue } = usePlayer();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    setData(null);
    musicApi
      .artist(id)
      .then((d) => alive && setData(d))
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [id]);

  if (loading) return <PageLoader />;
  if (error || !data) {
    return (
      <div className="page-inner">
        <div className="empty">
          <div className="empty-icon">
            <User size={24} />
          </div>
          <h3>Artist unavailable</h3>
          <p>{error || "We couldn't open this artist."}</p>
          <Link className="btn btn-ghost" to="/app">
            Back home
          </Link>
        </div>
      </div>
    );
  }

  const popular = data.sections?.find((s) => s.title === "Popular");
  const rest = (data.sections || []).filter((s) => s.title !== "Popular");
  const listeners = data.monthlyListeners || data.subtitle;

  return (
    <div className="page-inner">
      <DetailHeader
        art={data.art}
        round
        eyebrow={
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <BadgeCheck size={13} /> Verified artist
          </span>
        }
        title={data.name || data.title}
        fallback={
          <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", color: "#3a3a48" }}>
            <User size={44} />
          </div>
        }
        meta={
          <>
            {listeners ? <span>{listeners} monthly listeners</span> : null}
            {data.subscribers ? (
              <>
                {listeners ? <span className="sep" /> : null}
                <span>{data.subscribers} subscribers</span>
              </>
            ) : null}
          </>
        }
        actions={
          <>
            <button
              className="play-btn"
              onClick={() => popular?.items?.length && playQueue(popular.items, 0, data.name)}
              disabled={!popular?.items?.length}
              aria-label={`Play ${data.name}`}
            >
              <Play size={24} fill="currentColor" />
            </button>
            <button
              className="icon-btn"
              onClick={() => {
                if (!popular?.items?.length) return;
                const copy = [...popular.items].sort(() => Math.random() - 0.5);
                playQueue(copy, 0, `${data.name} · Shuffled`);
              }}
              disabled={!popular?.items?.length}
              aria-label="Shuffle popular songs"
              title="Shuffle"
            >
              <Shuffle size={19} />
            </button>
          </>
        }
        description={data.description ? `${data.description.slice(0, 300)}${data.description.length > 300 ? "…" : ""}` : ""}
      />

      {popular?.items?.length ? (
        <>
          <div className="shelf-head">
            <h2 className="shelf-title" style={{ fontSize: 22 }}>
              Popular
            </h2>
            <button className="shelf-link" onClick={() => playQueue(popular.items, 0, data.name)}>
              <Play size={12} fill="currentColor" /> Play all
            </button>
          </div>
          <div className="track-list">
            {popular.items.map((track, i) => (
              <TrackRow
                key={`${track.id}-${i}`}
                track={track}
                index={i}
                list={popular.items}
                contextLabel={data.name}
              />
            ))}
          </div>
        </>
      ) : null}

      {rest.map((section) => (
        <Shelf key={section.title} title={section.title}>
          {section.items.map((item, i) => (
            <MediaCard key={`${item.id}-${i}`} item={item} />
          ))}
        </Shelf>
      ))}
    </div>
  );
}
