import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Clock3, Disc3, Play, Shuffle } from "lucide-react";
import { musicApi } from "../lib/api";
import { usePlayer } from "../store/PlayerContext";
import { formatTime, plural } from "../lib/format";
import { TrackRow } from "../components/TrackRow";
import { DetailHeader } from "../components/DetailHeader";
import { PageLoader } from "../components/ui";

function shuffleList(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function AlbumPage() {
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
      .album(id)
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
            <Disc3 size={24} />
          </div>
          <h3>Album unavailable</h3>
          <p>{error || "We couldn't open this album."}</p>
          <Link className="btn btn-ghost" to="/app">
            Back home
          </Link>
        </div>
      </div>
    );
  }

  const total = data.tracks?.reduce((sum, t) => sum + (t.durationSeconds || 0), 0) || data.durationSeconds || 0;
  const artists = data.artists || [];

  return (
    <div className="page-inner">
      <DetailHeader
        art={data.art}
        eyebrow={data.type || "Album"}
        title={data.title}
        fallback={
          <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", color: "#3a3a48" }}>
            <Disc3 size={44} />
          </div>
        }
        meta={
          <>
            {artists.map((artist, i) => (
              <span key={`${artist.id}-${i}`}>
                {artist.id ? (
                  <Link to={`/app/artist/${artist.id}`}>
                    <b>{artist.name}</b>
                  </Link>
                ) : (
                  <b>{artist.name}</b>
                )}
                {i < artists.length - 1 ? ", " : ""}
              </span>
            ))}
            {data.year ? (
              <>
                <span className="sep" />
                <span>{data.year}</span>
              </>
            ) : null}
            <span className="sep" />
            <span>{plural(data.trackCount || data.tracks?.length || 0, "song")}</span>
            {total ? (
              <>
                <span className="sep" />
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <Clock3 size={12} /> {formatTime(total)}
                </span>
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
              aria-label="Play album"
            >
              <Play size={24} fill="currentColor" />
            </button>
            <button
              className="icon-btn"
              onClick={() => playQueue(shuffleList(data.tracks || []), 0, `${data.title} · Shuffled`)}
              disabled={!data.tracks?.length}
              aria-label="Shuffle album"
              title="Shuffle"
            >
              <Shuffle size={19} />
            </button>
          </>
        }
        description={data.description}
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
            showAlbum={false}
          />
        ))}
      </div>
    </div>
  );
}
