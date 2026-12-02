import { Link } from "react-router-dom";
import { Pause, Play } from "lucide-react";
import { usePlayer } from "../store/PlayerContext";
import { usePlayItem } from "../store/usePlayItem";
import { cx } from "../lib/format";
import { Artwork } from "./ui";

export function itemHref(item) {
  if (!item) return null;
  if (item.kind === "album") return `/app/album/${item.id}`;
  if (item.kind === "artist") return `/app/artist/${item.id}`;
  if (item.kind === "playlist") return `/app/ytplaylist/${item.id}`;
  return null;
}

export function MediaCard({ item, list = null, subtitle, round, onPlay }) {
  const { current, playing, toggle } = usePlayer();
  const playItem = usePlayItem();
  if (!item) return null;

  const isCurrent = current?.id === item.id;
  const href = itemHref(item);
  const isArtist = round ?? item.kind === "artist";
  const subtitleText = subtitle ?? item.subtitle ?? "";

  function runPlay(e) {
    e.preventDefault();
    e.stopPropagation();
    if (onPlay) onPlay(item, list);
    else if (isCurrent) toggle();
    else playItem(item, list);
  }

  function handleClick(e) {
    if (!href) {
      e.preventDefault();
      if (item.kind === "track") runPlay(e);
    }
  }

  const body = (
    <>
      <div className={cx("media-art", isArtist && "round")}>
        <Artwork art={item.art} alt={item.title} size={28} />
        <button
          className={cx("media-play", isCurrent && playing && "playing")}
          aria-label={isCurrent && playing ? `Pause ${item.title}` : `Play ${item.title}`}
          onClick={runPlay}
        >
          {isCurrent && playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        </button>
      </div>
      <div className="media-meta">
        <div className="media-title">{item.title}</div>
        {subtitleText ? <div className="media-sub">{subtitleText}</div> : null}
      </div>
    </>
  );

  if (href) {
    return (
      <Link className="media-card" to={href} onClick={handleClick}>
        {body}
      </Link>
    );
  }
  return (
    <div className="media-card" role="button" tabIndex={0} onClick={handleClick} onKeyDown={(e) => e.key === "Enter" && handleClick(e)}>
      {body}
    </div>
  );
}

export function Shelf({ title, action, children, grid = false, loading = false }) {
  return (
    <section className="shelf">
      <div className="shelf-head">
        <h2 className="shelf-title">{title}</h2>
        {action}
      </div>
      {grid ? <div className="card-grid">{children}</div> : <div className="shelf-scroll">{children}</div>}
    </section>
  );
}
