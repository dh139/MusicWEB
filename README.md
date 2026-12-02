# RASA

A music streaming experience built with the MERN stack. RASA pairs a near-black,
editorial interface with a real music catalogue from YouTube Music, so you can
search, play, save and organise actual songs instead of sample data.

The look and feel follows the *Music Website — UI/UX Design System*: base
`#07070A`, surfaces `#14141B` / `#1C1C25`, a single acid-lime accent `#D4FF3A`,
Space Grotesk for display type, Inter for everything else, and generous 8/16/24/40
spacing with pill controls.

---

## Stack

| Layer | Tech | Port |
| --- | --- | --- |
| Client | React 19 + Vite, JSX, React Router, plain CSS | `5173` (dev) |
| API | Node.js + Express, JWT auth, bcrypt | `5000` |
| Database | MongoDB (Mongoose) | `27017` |
| Music service | Python + FastAPI + [`ytmusicapi`](https://ytmusicapi.readthedocs.io/) | `8000` |

Playback uses the **YouTube IFrame Player API** in a hidden player. `ytmusicapi`
provides catalogue metadata and video IDs, while the IFrame player handles the
actual audio stream.

```
client (React/Vite)  ──►  server (Express)  ──►  ytmusic-service (FastAPI)  ──►  YouTube Music
        │                       │
        └── YouTube IFrame      └── MongoDB (users, likes, history, playlists)
```

---

## Features

- Landing page, app shell with sidebar, top bar and mobile bottom navigation.
- Home feed ("Good evening"), quick-pick mixes, trending shelves.
- Search across songs, albums, artists and playlists, with live suggestions,
  filters, moods/genres and browse tiles.
- Explore page with charts, moods and curated YouTube Music shelves.
- Album, artist and YouTube playlist detail pages.
- Full player: play/pause, next/previous, shuffle, repeat, seek, volume,
  queue panel, media-session integration and lyrics.
- Liked Songs and Recently Played.
- Accounts with JWT auth; personal playlists with add/remove tracks and delete.
- Guests can browse and like songs (likes stored in `localStorage`); signing in
  syncs the library.
- Responsive layout: desktop sidebar, mobile bottom nav and mini player.
- Toasts, dialogs, empty states, skeleton loaders and keyboard-friendly controls.

---

## Project structure

```
Music/
├─ client/                  React app (Vite)
│  ├─ src/
│  │  ├─ components/        Sidebar, PlayerBar, TrackRow, MediaCard, dialogs…
│  │  ├─ pages/             Landing, Home, Search, Explore, Library, detail pages…
│  │  ├─ store/             Auth, Library, Player and Toast contexts
│  │  ├─ lib/               API client, formatters, YouTube loader
│  │  └─ styles/            Design tokens + app styles
│  └─ vite.config.js        /api proxy → localhost:5000
├─ server/                  Express API
│  └─ src/
│     ├─ routes/            auth, music (proxy), library
│     ├─ models/            User, Like, History, Playlist
│     └─ index.js           App entry + static client serving
└─ ytmusic-service/         FastAPI bridge around ytmusicapi
   └─ main.py
```

---

## Prerequisites

- Node.js 18+ and npm
- Python 3.10+
- MongoDB running locally (or an Atlas connection string)

---

## Setup

### 1. Music service

```powershell
cd ytmusic-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn main:app --port 8000
```

Check it with `http://127.0.0.1:8000/health` → `{"ok":true,...}`.

### 2. API server

```powershell
cd server
npm install
copy .env.example .env   # then edit values
npm run dev
```

`server/.env`:

```ini
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/rasa
JWT_SECRET=replace-with-a-long-random-string
YTM_SERVICE_URL=http://127.0.0.1:8000
CLIENT_ORIGIN=http://localhost:5173
```

### 3. Client

```powershell
cd client
npm install
npm run dev
```

Open `http://localhost:5173`.

> Vite proxies `/api` to `http://localhost:5000`, so no client-side env vars are
> required in development.

---

## Production build

```powershell
cd client
npm run build        # emits client/dist

cd ..\server
npm start            # Express serves client/dist and the API on :5000
```

Open `http://localhost:5000`. For deployment, run the FastAPI service and the
Express server as separate processes (or containerise each), and point
`MONGO_URI`, `JWT_SECRET`, `YTM_SERVICE_URL` and `CLIENT_ORIGIN` at their
production values.

---

## API overview

### Node API (`/api`)

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service health |
| `POST` | `/auth/register` | Create account → token |
| `POST` | `/auth/login` | Log in → token |
| `GET` | `/auth/me` | Current user |
| `GET` | `/library` | Likes, playlists and recent history |
| `POST` | `/library/likes` | Toggle a liked track |
| `POST` | `/library/recent` | Record a play |
| `POST` | `/library/playlists` | Create playlist |
| `GET` | `/library/playlists/:id` | Playlist detail |
| `POST` | `/library/playlists/:id/tracks` | Add track |
| `DELETE` | `/library/playlists/:id/tracks/:trackId` | Remove track |
| `DELETE` | `/library/playlists/:id` | Delete playlist |
| `GET` | `/music/*` | Proxy to the Python service |

### Music service (`:8000`)

`/health`, `/home`, `/search`, `/suggest`, `/song/{id}`, `/album/{id}`,
`/artist/{id}`, `/playlist/{id}`, `/upnext`, `/lyrics/{id}`, `/moods`,
`/moods/{params}`, `/charts`, `/explore`.

Responses are normalised to a common shape:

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

- `ytmusicapi` is an unofficial YouTube Music client. If YouTube changes its
  internal API, the Python service may need a dependency update.
- Audio is played through YouTube's embedded player; stream URLs are never
  extracted by this project. Tracks that disallow embedding may fail to play.
- Songs with missing metadata from search use YouTube thumbnails and a
  "YouTube Music" / view-count fallback in place of an artist name.
- The guest library is device-local. Sign in to sync likes, history and
  playlists through MongoDB.
- Lyrics, search suggestions and charts are cached in-memory by the music
  service for a few minutes to keep responses fast.

---

## Scripts

| Directory | Command | Description |
| --- | --- | --- |
| `client` | `npm run dev` | Vite dev server |
| `client` | `npm run build` | Production build |
| `client` | `npm run preview` | Preview the build |
| `server` | `npm run dev` | Express with `--watch` |
| `server` | `npm start` | Express |
| `ytmusic-service` | `python -m uvicorn main:app --port 8000` | Music API |
