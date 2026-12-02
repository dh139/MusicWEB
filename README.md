# RASA

A music streaming experience built with **React + Node**, powered by real YouTube
Music catalogue data and the YouTube IFrame Player API.

RASA pairs a near-black editorial interface with a single acid-lime accent, then
lets the **current artwork repaint the room**: album art drives the ambient glow,
player gradient, progress fill and now-playing highlights while a track plays.
There is no sign-up, no account and no database — likes, playlists and listening
history live entirely in your browser.

The design language follows the *Music Website — UI/UX Design System*: base
`#07070A`, surfaces `#14141B` / `#1C1C25`, accent `#D4FF3A`, Space Grotesk for
display type, Inter for body text, and generous 8/16/24/40 spacing with pill
controls.

---

## Stack

| Layer | Tech | Where |
| --- | --- | --- |
| Client | React 19 + Vite, JSX, React Router, plain CSS | Vercel |
| API | Node.js 20+ + Express, [`youtubei.js`](https://github.com/LuanRT/YouTube.js) | Render |
| Playback | YouTube IFrame Player API (in-page, background-safe) | Browser |
| Library | `localStorage` (likes, playlists, history, volume) | Browser |

```
Vercel (React/Vite)  ──►  Render (Express + youtubei.js)  ──►  YouTube Music
        │
        └── YouTube IFrame Player (audio stream + Media Session)
```

---

## Features

- App shell opens directly at `/` — no marketing detour — with sidebar, top bar and mobile bottom navigation.
- Home feed, quick-pick mixes, trending shelves, Explore charts, moods and genres.
- Search across songs, albums, artists and playlists from one top-bar search box with live suggestions.
- Album, artist and YouTube playlist detail pages.
- **Song-driven theming** — cover art is sampled on a canvas into a palette that
  flows through ambient orbs, glass panels, gradients and controls.
- **Floating glass player** with shuffle, repeat, seek, volume, lyrics, keyboard
  shortcuts and a live queue. It stays hidden until you play something, then
  floats above the bottom edge with song-coloured light. Audio keeps playing
  when you switch tabs.
- **Full-screen mobile player** — swipe or tap down to collapse, working
  previous/next, seek, like, shuffle/repeat, lyrics and a queue bottom sheet.
- Liked Songs, Recently Played and personal playlists, all stored locally and
  synced across tabs.
- Media Session integration so OS/headset play, pause and skip controls work.
- Toasts, dialogs, empty states, skeleton loaders and keyboard-friendly controls.

---

## Project structure

```
Music/
├─ client/                  React app (Vite)
│  ├─ src/
│  │  ├─ components/        Sidebar, PlayerBar, MobilePlayer, QueuePanel, dialogs…
│  │  ├─ pages/             Home, Search, Explore, Library, detail pages…
│  │  ├─ store/             Library, Player and Toast contexts
│  │  ├─ lib/               API client, artwork colours, formatters, YouTube loader
│  │  └─ styles/            Design tokens + app styles
│  ├─ vercel.json           SPA rewrite for client-side routes
│  └─ vite.config.js        /api proxy → localhost:5000
├─ server/                  Express API (deploys to Render)
│  ├─ src/
│  │  ├─ routes/music.js    Normalised music endpoints
│  │  ├─ services/ytmusic.js youtubei.js data source
│  │  └─ index.js           App entry + optional static client serving
│  └─ .env.example
├─ render.yaml              Render blueprint (optional, one-click setup)
└─ package.json             Root build/start helpers
```

---

## Local development

Requires Node.js 20+ and npm. No Python, MongoDB or environment secrets needed.

### 1. API server

```powershell
cd server
npm install
copy .env.example .env   # defaults are fine for local dev
npm run dev              # http://localhost:5000
```

Check it with `http://127.0.0.1:5000/api/health` → `{"ok":true,...}`.

`server/.env`:

```ini
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
```

### 2. Client

```powershell
cd client
npm install
npm run dev              # http://localhost:5173
```

Vite proxies `/api` to `http://localhost:5000`, so no client env var is needed in
development.

### Root shortcuts

```powershell
npm run build   # install server + client deps, build the client
npm start       # start the API on :5000 (serves client/dist if built)
```

---

## Deployment

### API → Render

1. Create a **Web Service** from this repository.
2. Set **Root Directory** to `server`.
3. Build command: `npm install`
4. Start command: `npm start`
5. Health check path: `/api/health`
6. Environment variables:

   ```ini
   CLIENT_ORIGIN=https://your-app.vercel.app,http://localhost:5173
   ```

   Render injects `PORT` automatically. Comma-separate production, preview and
   local origins; no trailing slash. `NODE_VERSION` is pinned by `render.yaml`
   and the `engines` field.

> Alternatively, point Render at the repository root and use the blueprint in
> `render.yaml`.

### Client → Vercel

1. Import the repository and set **Root Directory** to `client`.
2. Framework preset: **Vite**. Build command `npm run build`, output `dist`.
3. Environment variable:

   ```ini
   VITE_API_URL=https://your-service.onrender.com/api
   ```

4. Deploy. `client/vercel.json` rewrites all routes to `index.html`, so deep
   links such as `/app/album/…` work on refresh.

Finally, make sure the Vercel domain is present in the Render `CLIENT_ORIGIN`
list, then redeploy the API if you changed it.

---

## API overview

All routes are prefixed with `/api`.

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service health |
| `GET` | `/music/home` | Home feed and shelves |
| `GET` | `/music/explore` | Explore shelves |
| `GET` | `/music/charts?country=IN` | Charts by country |
| `GET` | `/music/moods` | Mood and genre tiles |
| `GET` | `/music/mood/:params` | Mood/genre results |
| `GET` | `/music/search?q=&filter=&limit=` | Search |
| `GET` | `/music/suggest?q=` | Search suggestions |
| `GET` | `/music/track/:id` | Track metadata |
| `GET` | `/music/album/:id` | Album detail |
| `GET` | `/music/artist/:id` | Artist detail |
| `GET` | `/music/playlist/:id` | YouTube playlist detail |
| `GET` | `/music/upnext?videoId=&limit=` | Up-next radio |
| `GET` | `/music/lyrics/:id` | Lyrics |

Tracks are normalised to a common shape:

```json
{
  "kind": "track",
  "id": "videoId",
  "title": "Song title",
  "artists": [{ "name": "Artist", "id": "channelId" }],
  "art": { "small": "...", "medium": "...", "large": "..." },
  "duration": "3:42",
  "durationSeconds": 222
}
```

---

## Notes and limitations

- `youtubei.js` is an unofficial YouTube Music client. If YouTube changes its
  internal API, `server` may need a dependency bump.
- Audio is played through YouTube's embedded player; stream URLs are never
  extracted by this project. Tracks that disallow embedding may fail to play.
- Likes, playlists and history are **device-local**. Clearing browser storage
  removes them; there is no cloud sync by design.
- Artwork palette extraction needs CORS-enabled thumbnails (`i.ytimg.com`). If a
  canvas is tainted, RASA falls back to a deterministic palette per track.
- Autoplay may require the first tap/click, per browser policy. After the first
  interaction, playback continues across tab switches.
- Home, search and chart responses are cached in memory by the Node service.

---

## Scripts

| Directory | Command | Description |
| --- | --- | --- |
| root | `npm run build` | Install deps and build the client |
| root | `npm start` | Start the API server |
| `client` | `npm run dev` | Vite dev server |
| `client` | `npm run build` | Production build |
| `client` | `npm run preview` | Preview the build |
| `server` | `npm run dev` | Express with `--watch` |
| `server` | `npm start` | Express |
