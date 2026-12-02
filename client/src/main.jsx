import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { ToastProvider } from "./store/ToastContext";
import { AuthProvider } from "./store/AuthContext";
import { LibraryProvider } from "./store/LibraryContext";
import { PlayerProvider } from "./store/PlayerContext";
import "./styles/tokens.css";
import "./styles/app.css";

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <ToastProvider>
      <AuthProvider>
        <LibraryProvider>
          <PlayerProvider>
            <App />
          </PlayerProvider>
        </LibraryProvider>
      </AuthProvider>
    </ToastProvider>
  </BrowserRouter>
);
