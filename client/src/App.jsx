import { useEffect, useRef, useState } from "react";
import { Outlet, Route, Routes, useLocation } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import TopBar from "./components/TopBar";
import MobileNav from "./components/MobileNav";
import MobilePlayer from "./components/MobilePlayer";
import PlayerBar from "./components/PlayerBar";
import QueuePanel from "./components/QueuePanel";
import Landing from "./pages/Landing";
import AuthPage from "./pages/AuthPage";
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
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    pageRef.current?.scrollTo({ top: 0 });
    setScrolled(false);
  }, [location.pathname]);

  return (
    <div className="shell">
      <Sidebar />
      <main className="main">
        <TopBar scrolled={scrolled} />
        <div
          className="page"
          ref={pageRef}
          onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 8)}
        >
          <Outlet />
        </div>
      </main>
      <PlayerBar />
      <MobilePlayer />
      <MobileNav />
      <QueuePanel />
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/signup" element={<AuthPage mode="register" />} />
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
