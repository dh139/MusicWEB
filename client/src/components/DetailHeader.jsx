import { Artwork } from "./ui";
import { cx } from "../lib/format";

export function DetailHeader({ art, round = false, eyebrow, title, meta, actions, description, fallback }) {
  return (
    <>
      <div className="detail-hero">
        <div className={cx("detail-art", round && "round")}>
          {art ? <Artwork art={art} alt={title} size={44} prefer="large" /> : fallback}
        </div>
        <div className="detail-info">
          <span className="eyebrow">{eyebrow}</span>
          <h1 className="detail-title">{title}</h1>
          {meta ? <div className="detail-meta">{meta}</div> : null}
          {actions ? <div className="detail-actions">{actions}</div> : null}
        </div>
      </div>
      {description ? <p className="detail-desc">{description}</p> : null}
    </>
  );
}
