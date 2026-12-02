import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Disc3, Loader2 } from "lucide-react";
import { useAuth } from "../store/AuthContext";

export default function AuthPage({ mode = "login" }) {
  const isRegister = mode === "register";
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const next = new URLSearchParams(location.search).get("next") || "/app";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={next} replace />;

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (isRegister) await register(name, email, password);
      else await login(email, password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-visual">
        <Link to="/" className="landing-logo">
          <span className="brand-mark" /> RASA
        </Link>
        <blockquote>
          Sound,
          <br />
          without the <em>noise.</em>
        </blockquote>
        <p>
          A quiet, near-black space for the music you love. Lossless audio, thoughtful discovery and a
          library that feels like yours.
        </p>
      </aside>

      <div className="auth-form-wrap">
        <div className="auth-card">
          <span className="badge badge-accent" style={{ marginBottom: 16 }}>
            <Disc3 size={12} /> {isRegister ? "Free while in beta" : "Good to see you"}
          </span>
          <h1>{isRegister ? "Create your account" : "Welcome back"}</h1>
          <p className="sub">
            {isRegister
              ? "Save songs, build playlists and pick up where you left off."
              : "Log in to reach your library, likes and playlists."}
          </p>

          {error ? <div className="form-error">{error}</div> : null}

          <form onSubmit={submit}>
            {isRegister ? (
              <div className="field">
                <label htmlFor="name">Name</label>
                <input
                  id="name"
                  className="input"
                  autoComplete="name"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            ) : null}

            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                className="input"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                className="input"
                autoComplete={isRegister ? "new-password" : "current-password"}
                placeholder={isRegister ? "At least 6 characters" : "Your password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
              />
            </div>

            <button className="btn btn-accent btn-block" type="submit" disabled={busy} style={{ marginTop: 8 }}>
              {busy ? (
                <>
                  <Loader2 size={17} className="spin" /> Please wait…
                </>
              ) : (
                <>
                  {isRegister ? "Create account" : "Log in"} <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <p className="auth-switch">
            {isRegister ? (
              <>
                Already have an account? <Link to="/login">Log in</Link>
              </>
            ) : (
              <>
                New to RASA? <Link to="/signup">Create a free account</Link>
              </>
            )}
          </p>

          <p className="auth-terms">
            By continuing you agree to keep the music playing and the volume reasonable. Playback is streamed
            from YouTube Music.
          </p>
        </div>
      </div>
    </div>
  );
}
