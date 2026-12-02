import { useEffect, useState } from "react";
import { Music2 } from "lucide-react";
import { cx } from "../lib/format";

export function Artwork({ art, alt = "", size = 22, className = "", prefer }) {
  const preferred = prefer ? art?.[prefer] : null;
  const fallback = art?.medium || art?.small || art?.large;
  const initial = preferred || fallback;
  const [src, setSrc] = useState(initial);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSrc(initial);
    setFailed(false);
  }, [initial]);

  if (!src || failed) {
    return (
      <div className={cx("art-fallback", className)} aria-hidden="true">
        <Music2 size={size} />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      draggable="false"
      className={className}
      onError={() => {
        if (fallback && src !== fallback) setSrc(fallback);
        else setFailed(true);
      }}
    />
  );
}

export function EmptyState({ icon, title, description, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon || <Music2 size={26} />}</div>
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {action}
    </div>
  );
}

export function CardSkeletonRow({ count = 6 }) {
  return (
    <div className="shelf-scroll" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div className="sk-card" key={i}>
          <div className="skeleton sk-art" />
          <div className="skeleton sk-line" />
          <div className="skeleton sk-line short" />
        </div>
      ))}
    </div>
  );
}

export function TrackSkeletonRows({ count = 8 }) {
  return (
    <div aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div className="sk-row" key={i}>
          <div className="skeleton sk-art" />
          <div style={{ flex: 1 }}>
            <div className="skeleton sk-line" style={{ width: `${40 + ((i * 17) % 40)}%`, marginTop: 0 }} />
            <div className="skeleton sk-line short" style={{ width: "25%" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PageLoader() {
  return <div className="loading-line" role="progressbar" aria-label="Loading" />;
}
