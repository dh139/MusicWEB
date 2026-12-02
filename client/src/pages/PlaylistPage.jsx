import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ListMusic, Play, Shuffle } from "lucide-react";
import { musicApi } from "../lib/api";
import { usePlayer } from "../store/PlayerContext";
import { formatTime, plural } from "../lib/format";
import { TrackRow } from "../components/TrackRow";
import { DetailHeader } from "../components/DetailHeader";
import { PageLoader } from "../components/ui";

export default function PlaylistPage() {
  const { id } = useParams();
  const { playQueue } = usePlayer();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    setData(null);
    musicApi
      .playlist(id)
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
            <ListMusic size={24} />
          </div>
          <h3>Playlist unavailable</h3>
          <p>{error || "We couldn't open this playlist."}</p>
          <Link className="btn btn-ghost" to="/app">
            Back home
          </Link>
        </div>
      </div>
    );
  }

  const total = data.tracks?.reduce((sum, t) => sum + (t.durationSeconds || 0), 0) || data.durationSeconds || 0;
  const description = data.description || "";

  return (
    <div className="page-inner">
      <DetailHeader
        art={data.art}
        eyebrow="Playlist"
        title={data.title}
        fallback={
          <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", color: "#3a3a48" }}>
            <ListMusic size={44} />
          </div>
        }
        meta={
          <>
            {data.author ? <b>{data.author}</b> : null}
            <span className="sep" />
            <span>{plural(data.trackCount || data.tracks?.length || 0, "song")}</span>
            {total ? (
              <>
                <span className="sep" />
                <span>{formatTime(total)}</span>
              </>
            ) : null}
            {data.year ? (
              <>
                <span className="sep" />
                <span>{data.year}</span>
              </>
            ) : null}
          </>
        }
        actions={
          <>
            <button
              className="play-btn"
              onClick={() => playQueue(data.tracks, 0, data.title)}
              disabled={!data.tracks?.length}
              aria-label="Play playlist"
            >
              <Play size={24} fill="currentColor" />
            </button>
            <button
              className="icon-btn"
              onClick={() => {
                if (!data.tracks?.length) return;
                const copy = [...data.tracks].sort(() => Math.random() - 0.5);
                playQueue(copy, 0, `${data.title} · Shuffled`);
              }}
              disabled={!data.tracks?.length}
              aria-label="Shuffle playlist"
              title="Shuffle"
            >
              <Shuffle size={19} />
            </button>
          </>
        }
        description={
          description ? (
            <span>
              {expanded ? description : `${description.slice(0, 320)}${description.length > 320 ? "…" : ""}`}
              {description.length > 320 ? (
                <button
                  onClick={() => setExpanded((v) => !v)}
                  style={{ color: "var(--text)", marginLeft: 6, textDecoration: "underline" }}
                >
                  {expanded ? "Show less" : "Read more"}
                </button>
              ) : null}
            </span>
          ) : ""
        }
      />

      <div className="section-rule" />

      <div className="track-list">
        {data.tracks?.map((track, i) => (
          <TrackRow
            key={`${track.id}-${i}`}
            track={track}
            index={i}
            list={data.tracks}
            contextLabel={data.title}
          />
        ))}
      </div>

      {!data.tracks?.length ? (
        <div className="empty">
          <h3>This playlist is empty</h3>
          <p>YouTube Music didn't return any playable songs for this collection.</p>
        </div>
      ) : null}
    </div>
  );
}
