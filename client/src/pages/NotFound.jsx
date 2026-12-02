import { Link } from "react-router-dom";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="auth-page" style={{ gridTemplateColumns: "1fr" }}>
      <div className="auth-form-wrap">
        <div className="auth-card" style={{ textAlign: "center" }}>
          <div className="empty-icon" style={{ margin: "0 auto 20px" }}>
            <Compass size={26} />
          </div>
          <h1>This track doesn't exist</h1>
          <p className="sub" style={{ marginTop: 8 }}>
            The page you're looking for slipped off the setlist.
          </p>
          <Link className="btn btn-accent" to="/app">
            Back to the music
          </Link>
        </div>
      </div>
    </div>
  );
}
