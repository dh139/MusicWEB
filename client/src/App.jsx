import { useEffect, useRef } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import TopBar from "./components/TopBar";
import MobileNav from "./components/MobileNav";
import MobilePlayer from "./components/MobilePlayer";
import PlayerBar from "./components/PlayerBar";
import QueuePanel from "./components/QueuePanel";
import { usePlayer } from "./store/PlayerContext";
import Home from "./pages/Home";
import Search from "./pages/Search";
import Explore from "./pages/Explore";
import Library from "./pages/Library";
import LikedSongs from "./pages/LikedSongs";
import AlbumPage from "./pages/AlbumPage";
import ArtistPage from "./pages/ArtistPage";
import PlaylistPage from "./pages/PlaylistPage";
import UserPlaylistPage from "./pages/UserPlaylistPage";
import NotFound from "./pages/NotFound";

function AppShell() {
  const pageRef = useRef(null);
  const location = useLocation();
  const { current } = usePlayer();

  useEffect(() => {
    pageRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className={`shell ${current ? "has-player" : "is-idle"}`}>
      <div className="ambient" aria-hidden="true" />
      <Sidebar />
      <main className="main">
        <TopBar />
        <div className="page" ref={pageRef}>
          <Outlet />
        </div>
      </main>
      {current ? <PlayerBar /> : null}
      <MobilePlayer />
      <MobileNav />
      <QueuePanel />
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/app" replace />} />
      <Route path="/app" element={<AppShell />}>
        <Route index element={<Home />} />
        <Route path="search" element={<Search />} />
        <Route path="explore" element={<Explore />} />
        <Route path="library" element={<Library />} />
        <Route path="liked" element={<LikedSongs />} />
        <Route path="album/:id" element={<AlbumPage />} />
        <Route path="artist/:id" element={<ArtistPage />} />
        <Route path="playlist/:id" element={<UserPlaylistPage />} />
        <Route path="ytplaylist/:id" element={<PlaylistPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
