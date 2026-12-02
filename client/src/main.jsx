import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { ToastProvider } from "./store/ToastContext";
import { LibraryProvider } from "./store/LibraryContext";
import { PlayerProvider } from "./store/PlayerContext";
import "./styles/tokens.css";
import "./styles/app.css";

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <ToastProvider>
      <LibraryProvider>
        <PlayerProvider>
          <App />
        </PlayerProvider>
      </LibraryProvider>
    </ToastProvider>
  </BrowserRouter>
);
