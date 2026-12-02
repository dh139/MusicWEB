import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  AudioLines,
  Download,
  Headphones,
  Pause,
  Play,
  Sparkles,
} from "lucide-react";
import { musicApi } from "../lib/api";
import { usePlayer } from "../store/PlayerContext";
import { usePlayItem } from "../store/usePlayItem";
import { artistNames, formatTime } from "../lib/format";
import { MediaCard } from "../components/MediaCard";
import { Artwork } from "../components/ui";

const FEATURES = [
  {
    icon: AudioLines,
    title: "Lossless sound",
    body: "Hear every layer the way it was mixed — full-resolution audio that stays out of the way of the music.",
  },
  {
    icon: Sparkles,
    title: "Smart discovery",
    body: "Recommendations that follow your taste, not the algorithm's mood. New releases, deep cuts, and the right next song.",
  },
  {
    icon: Download,
    title: "Listen offline",
    body: "Save albums and playlists for flights, trains and dead zones. Your library travels with you.",
  },
];

export default function Landing() {
  const { playQueue, current, playing, toggle } = usePlayer();
  const playItem = usePlayItem();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let alive = true;
    musicApi
      .home()
      .then((d) => alive && setData(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const el = document.querySelector(".landing");
    if (!el) return;
    const onScroll = () => setScrolled(el.scrollTop > 12);
    el.addEventListener("scroll", onScroll);
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const featured = data?.listenNow?.[0] || null;
  const seen = new Set();
  const trending = (data?.sections || [])
    .flatMap((section) => section.items)
    .filter((item) => {
      if (!item?.id || seen.has(item.id) || item.kind === "track") return false;
      seen.add(item.id);
      return true;
    })
    .slice(0, 6);

  function startListening(track) {
    if (track) playQueue([track], 0, track.title);
    navigate("/app");
  }

  return (
    <div className="landing">
      <div className="landing-inner">
        <nav className={`landing-nav ${scrolled ? "scrolled" : ""}`}>
          <Link to="/" className="landing-logo">
            <span className="brand-mark" />
            RASA
          </Link>
          <div className="landing-links">
            <a href="#trending">Discover</a>
            <Link to="/app/explore">Artists</Link>
            <Link to="/app/library">Playlists</Link>
            <a href="#pricing">Pricing</a>
          </div>
          <div className="landing-nav-actions">
            <Link className="btn btn-ghost" to="/login">
              Log in
            </Link>
            <Link className="btn btn-accent" to="/signup">
              Get started
            </Link>
          </div>
        </nav>

        <section className="hero">
          <div className="hero-copy">
            <span className="hero-badge">
              <i /> New · Lossless audio, everywhere
            </span>
            <h1>
              Music that
              <br />
              moves with you.
            </h1>
            <p className="hero-sub">
              Stream, discover and collect the songs you love in a space designed around sound.
            </p>
            <div className="hero-actions">
              <button className="btn btn-accent" onClick={() => startListening(featured)}>
                Start listening
                <ArrowRight size={17} />
              </button>
              <Link className="btn btn-ghost" to="/app/explore">
                <Headphones size={17} /> Explore library
              </Link>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-stack">
              <div className="hero-cover">
                <Artwork art={featured?.art} alt={featured?.title || "Featured artwork"} size={48} prefer="large" />
                <button
                  className="hero-play"
                  aria-label={playing ? "Pause" : "Play featured track"}
                  onClick={() => {
                    if (featured && current?.id === featured.id) toggle();
                    else startListening(featured);
                  }}
                >
                  {playing && featured && current?.id === featured.id ? (
                    <Pause size={20} fill="currentColor" />
                  ) : (
                    <Play size={20} fill="currentColor" />
                  )}
                </button>
                <div className="hero-cover-info">
                  <span className="eyebrow">Featured · Today</span>
                  <div className="hero-cover-title">{featured?.title || "Your next favourite song"}</div>
                  <div className="hero-cover-artist">
                    {featured ? artistNames(featured.artists) : "Curated by RASA"}
                  </div>
                  <div className="hero-progress">
                    <span>1:12</span>
                    <span className="bar">
                      <span />
                    </span>
                    <span>{featured?.duration || formatTime(featured?.durationSeconds) || "3:24"}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-section" id="trending">
          <div className="landing-section-head">
            <div>
              <h2>Trending now</h2>
              <p>What everyone has on repeat this week.</p>
            </div>
            <Link className="link-arrow" to="/app">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          <div className="shelf-scroll" style={{ gridAutoColumns: "180px" }}>
            {trending.length
              ? trending.map((item, i) => (
                  <MediaCard
                    key={`${item.id}-${i}`}
                    item={item}
                    onPlay={async (picked) => {
                      await playItem(picked);
                      navigate("/app");
                    }}
                  />
                ))
              : Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="sk-card">
                    <div className="skeleton sk-art" />
                    <div className="skeleton sk-line" />
                    <div className="skeleton sk-line short" />
                  </div>
                ))}
          </div>
        </section>

        <section className="landing-section" id="features">
          <div className="landing-section-head">
            <div>
              <h2>Built around the music</h2>
              <p>No clutter. No noise. Just sound, and the space to hear it.</p>
            </div>
          </div>
          <div className="feature-grid">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <article className="feature" key={title}>
                <div className="feature-icon">
                  <Icon size={20} />
                </div>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="cta-band" id="pricing">
          <div>
            <span className="eyebrow">Free while in beta</span>
            <h2 style={{ marginTop: 12 }}>Your next favourite song is waiting.</h2>
            <p>Unlimited listening, your library and every new release — no card required.</p>
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link className="btn btn-accent" to="/signup">
              Get started free <ArrowRight size={17} />
            </Link>
            <Link className="btn btn-ghost" to="/app">
              Browse as guest
            </Link>
          </div>
        </section>

        <footer className="landing-footer">
          <span>© {new Date().getFullYear()} RASA. Music for the way you listen.</span>
          <div className="links">
            <a href="#trending">Discover</a>
            <Link to="/app/explore">Explore</Link>
            <Link to="/signup">Create account</Link>
          </div>
          <span className="muted" style={{ fontSize: 11.5 }}>
            Playback powered by YouTube Music
          </span>
        </footer>
      </div>
    </div>
  );
}
