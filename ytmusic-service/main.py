"""
RASA — ytmusicapi bridge service.

A thin, cached FastAPI layer over ytmusicapi. The Node/Express API talks to
this service; the React client never touches YouTube directly.

Run:
    uvicorn main:app --port 8000
"""
from __future__ import annotations

import re
import threading
import time
from typing import Any, Callable

import ytmusicapi
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from ytmusicapi import YTMusic

# --------------------------------------------------------------------------- #
# ytmusicapi client (thread-local: the client is not thread-safe)
# --------------------------------------------------------------------------- #
_local = threading.local()


def yt() -> YTMusic:
    client = getattr(_local, "client", None)
    if client is None:
        client = YTMusic()
        _local.client = client
    return client


# --------------------------------------------------------------------------- #
# Tiny TTL cache
# --------------------------------------------------------------------------- #
_cache: dict[str, tuple[float, Any]] = {}
_cache_lock = threading.Lock()
_CACHE_MAX = 500


def cached(ttl: int, key: str, producer: Callable[[], Any]) -> Any:
    now = time.time()
    with _cache_lock:
        hit = _cache.get(key)
        if hit and now - hit[0] < ttl:
            return hit[1]
    value = producer()
    with _cache_lock:
        if len(_cache) > _CACHE_MAX:
            oldest = sorted(_cache.items(), key=lambda kv: kv[1][0])[:100]
            for k, _ in oldest:
                _cache.pop(k, None)
        _cache[key] = (now, value)
    return value


# --------------------------------------------------------------------------- #
# Normalisation helpers
# --------------------------------------------------------------------------- #
def best_thumb(thumbs: Any, target: int = 544) -> str | None:
    if not thumbs or not isinstance(thumbs, list):
        return None
    valid = [t for t in thumbs if isinstance(t, dict) and t.get("url")]
    if not valid:
        return None
    ordered = sorted(valid, key=lambda t: t.get("width") or t.get("height") or 0)
    for t in ordered:
        if (t.get("width") or 0) >= target:
            return t["url"]
    return ordered[-1]["url"]


def art(thumbs: Any) -> dict:
    """A small set of artwork sizes the UI can choose from."""
    if not thumbs or not isinstance(thumbs, list):
        return {"small": None, "medium": None, "large": None}
    ordered = sorted(
        [t for t in thumbs if isinstance(t, dict) and t.get("url")],
        key=lambda t: t.get("width") or 0,
    )
    if not ordered:
        return {"small": None, "medium": None, "large": None}

    def pick(size: int) -> str:
        for t in ordered:
            if (t.get("width") or 0) >= size:
                return t["url"]
        return ordered[-1]["url"]

    return {"small": pick(120), "medium": pick(320), "large": pick(640)}


def norm_artists(value: Any) -> list[dict]:
    if not value:
        return []
    if isinstance(value, str):
        return [{"name": value, "id": None}]
    out = []
    for item in value:
        if isinstance(item, str):
            out.append({"name": item, "id": None})
        elif isinstance(item, dict):
            name = item.get("name") or item.get("title")
            if name:
                out.append({"name": name, "id": item.get("id") or item.get("browseId")})
    return out


def parse_duration(text: Any) -> int:
    if not text or not isinstance(text, str):
        return 0
    parts = text.strip().split(":")
    try:
        nums = [int(p) for p in parts]
    except ValueError:
        return 0
    if len(nums) == 2:
        return nums[0] * 60 + nums[1]
    if len(nums) == 3:
        return nums[0] * 3600 + nums[1] * 60 + nums[2]
    return 0


def norm_track(raw: dict, album_meta: dict | None = None) -> dict | None:
    if not isinstance(raw, dict):
        return None
    video_id = raw.get("videoId") or raw.get("videoID")
    if not video_id:
        return None
    if raw.get("videoType") == "MUSIC_VIDEO_TYPE_PODCAST_EPISODE":
        return None

    album_raw = raw.get("album")
    if isinstance(album_raw, dict):
        album_name = album_raw.get("name")
        album_id = album_raw.get("id")
    else:
        album_name = album_raw or (album_meta or {}).get("title")
        album_id = (album_meta or {}).get("id") or (album_meta or {}).get("browseId")

    duration_text = raw.get("duration") or raw.get("length") or ""
    duration_seconds = raw.get("duration_seconds") or parse_duration(duration_text)

    thumbs = raw.get("thumbnails") or raw.get("thumbnail")
    art_set = art(thumbs)
    widths = [t.get("width") or 0 for t in thumbs] if isinstance(thumbs, list) else []
    max_width = max(widths or [0])
    album_art = (album_meta or {}).get("art") or {}
    if album_art.get("medium"):
        art_set = album_art
    elif max_width < 400:
        # Small square thumbnails look soft at card size — fall back to the
        # video stills, which are larger and crop nicely into a square.
        art_set = {
            "small": f"https://i.ytimg.com/vi/{video_id}/mqdefault.jpg",
            "medium": f"https://i.ytimg.com/vi/{video_id}/mqdefault.jpg",
            "large": f"https://i.ytimg.com/vi/{video_id}/maxresdefault.jpg",
        }

    artist_value = raw.get("artists") or raw.get("artist")
    if not artist_value:
        author = raw.get("author")
        if isinstance(author, dict):
            artist_value = [{"name": author.get("name"), "id": author.get("id")}]
        elif author:
            artist_value = [{"name": author, "id": None}]

    return {
        "id": video_id,
        "title": raw.get("title") or "Unknown track",
        "artists": norm_artists(artist_value),
        "album": album_name or None,
        "albumId": album_id or None,
        "art": art_set,
        "duration": duration_text,
        "durationSeconds": duration_seconds,
        "year": raw.get("year") or (album_meta or {}).get("year"),
        "explicit": bool(raw.get("isExplicit")),
        "views": raw.get("views"),
    }


def norm_album(raw: dict) -> dict | None:
    if not isinstance(raw, dict):
        return None
    browse_id = raw.get("browseId")
    if not browse_id:
        return None
    return {
        "kind": "album",
        "id": browse_id,
        "title": raw.get("title") or "Untitled album",
        "subtitle": ", ".join(a["name"] for a in norm_artists(raw.get("artists"))[:2]),
        "artists": norm_artists(raw.get("artists")),
        "art": art(raw.get("thumbnails")),
        "year": raw.get("year"),
        "type": raw.get("type"),
        "explicit": bool(raw.get("isExplicit")),
        "trackCount": raw.get("trackCount"),
    }


def norm_playlist(raw: dict) -> dict | None:
    if not isinstance(raw, dict):
        return None
    browse_id = raw.get("browseId") or raw.get("playlistId") or raw.get("id")
    if not browse_id:
        return None
    author = raw.get("author")
    if isinstance(author, dict):
        author = author.get("name")
    return {
        "kind": "playlist",
        "id": browse_id,
        "title": raw.get("title") or "Untitled playlist",
        "subtitle": author or "",
        "artists": [{"name": author, "id": None}] if author else [],
        "art": art(raw.get("thumbnails")),
        "year": raw.get("year"),
        "trackCount": raw.get("trackCount") or raw.get("itemCount"),
    }


def norm_artist(raw: dict) -> dict | None:
    if not isinstance(raw, dict):
        return None
    browse_id = raw.get("browseId")
    if not browse_id:
        return None
    name = raw.get("artist") or raw.get("title")
    if not name:
        return None
    return {
        "kind": "artist",
        "id": browse_id,
        "title": name,
        "subtitle": "Artist",
        "artists": [{"name": name, "id": browse_id}],
        "art": art(raw.get("thumbnails")),
    }


def norm_generic(raw: dict) -> dict | None:
    """Classify an arbitrary ytmusicapi result into track | album | playlist | artist."""
    if not isinstance(raw, dict):
        return None
    result_type = raw.get("resultType")
    if raw.get("videoId"):
        track = norm_track(raw)
        if not track:
            return None
        return {"kind": "track", **track}
    if result_type == "artist" or (raw.get("browseId", "").startswith("UC") and raw.get("artist")):
        return norm_artist(raw)
    if raw.get("browseId", "").startswith("MPRE") or result_type == "album":
        return norm_album(raw)
    if result_type == "playlist" or raw.get("playlistId") or raw.get("browseId", "").startswith(("VL", "PL")):
        return norm_playlist(raw)
    if raw.get("browseId"):
        return norm_album(raw)
    return None


def section_from_items(title: str, raw_items: list, limit: int = 14) -> dict | None:
    items = []
    seen = set()
    for raw in raw_items:
        item = norm_generic(raw)
        if not item:
            continue
        if item["id"] in seen:
            continue
        seen.add(item["id"])
        items.append(item)
        if len(items) >= limit:
            break
    if not items:
        return None
    return {"title": title, "items": items}


# --------------------------------------------------------------------------- #
# App
# --------------------------------------------------------------------------- #
app = FastAPI(title="RASA Music API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def safe(fn: Callable[[], Any], detail: str = "Music service unavailable"):
    try:
        return fn()
    except Exception as exc:  # noqa: BLE001 - surface a clean error to the client
        raise HTTPException(status_code=502, detail=f"{detail}: {exc}") from exc


@app.get("/health")
def health():
    return {"ok": True, "ytmusicapi": ytmusicapi.__version__}


@app.get("/home")
def home(limit: int = 12):
    def build():
        sections = yt().get_home(limit=12)
        out = []
        listen_now = []
        for section in sections:
            title = section.get("title") or "Made for you"
            contents = section.get("contents") or []
            normalised = section_from_items(title, contents, limit=limit)
            if not normalised:
                continue
            if not listen_now and all(item["kind"] == "track" for item in normalised["items"]):
                listen_now = normalised["items"][:8]
            out.append(normalised)
        return {"listenNow": listen_now, "sections": out[:8]}

    return cached(600, f"home:{limit}", lambda: safe(build))


@app.get("/search")
def search(
    q: str = Query(..., min_length=1),
    filter: str | None = None,
    limit: int = 20,
):
    allowed = {
        "songs",
        "videos",
        "albums",
        "artists",
        "playlists",
        "community_playlists",
        "featured_playlists",
    }
    if filter not in allowed:
        filter = None

    def build():
        results = yt().search(q, filter=filter, limit=limit)
        items = []
        seen = set()
        for raw in results:
            item = norm_generic(raw)
            if not item or item["id"] in seen:
                continue
            seen.add(item["id"])
            items.append(item)
        return {"query": q, "items": items}

    return cached(300, f"search:{q.lower()}:{filter}:{limit}", lambda: safe(build))


@app.get("/suggest")
def suggest(q: str = Query(..., min_length=1)):
    def build():
        try:
            return {"items": yt().get_search_suggestions(q)[:8]}
        except Exception:
            return {"items": []}

    return cached(600, f"suggest:{q.lower()}", build)


@app.get("/song/{video_id}")
def song(video_id: str):
    def build():
        data = yt().get_song(video_id)
        details = data.get("videoDetails") or {}
        status = (data.get("playabilityStatus") or {}).get("status")
        embeddable = (data.get("playabilityStatus") or {}).get("playableInEmbed", True)
        return {
            "id": video_id,
            "title": details.get("title"),
            "durationSeconds": int(details.get("lengthSeconds") or 0),
            "views": details.get("viewCount"),
            "playable": status == "OK",
            "embeddable": bool(embeddable),
            "streaming": bool(data.get("streamingData")),
        }

    return cached(1800, f"song:{video_id}", lambda: safe(build))


@app.get("/album/{browse_id}")
def album(browse_id: str):
    def build():
        data = yt().get_album(browse_id)
        meta = {
            "id": browse_id,
            "title": data.get("title"),
            "year": data.get("year"),
            "art": art(data.get("thumbnails")),
        }
        tracks = [t for t in (norm_track(x, meta) for x in data.get("tracks", [])) if t]
        for index, track in enumerate(tracks):
            track["trackNumber"] = index + 1
        return {
            "kind": "album",
            "id": browse_id,
            "title": data.get("title"),
            "subtitle": ", ".join(a["name"] for a in norm_artists(data.get("artists"))),
            "artists": norm_artists(data.get("artists")),
            "art": art(data.get("thumbnails")),
            "year": data.get("year"),
            "type": data.get("type"),
            "description": data.get("description"),
            "trackCount": data.get("trackCount") or len(tracks),
            "durationSeconds": data.get("duration_seconds"),
            "explicit": bool(data.get("isExplicit")),
            "tracks": tracks,
        }

    return cached(1800, f"album:{browse_id}", lambda: safe(build))


@app.get("/artist/{browse_id}")
def artist(browse_id: str):
    def build():
        data = yt().get_artist(browse_id)
        sections = []
        for key, title in (
            ("songs", "Popular"),
            ("albums", "Albums"),
            ("singles", "Singles & EPs"),
            ("videos", "Videos"),
        ):
            block = data.get(key) or {}
            results = block.get("results") if isinstance(block, dict) else None
            if not results:
                continue
            items = []
            for raw in results:
                if key == "songs":
                    item = norm_track(raw)
                    if item:
                        item["kind"] = "track"
                        items.append(item)
                else:
                    item = norm_generic(raw) if raw.get("videoId") else norm_album(raw)
                    if item:
                        items.append(item)
            if items:
                sections.append({"title": title, "items": items[:12], "layout": "row"})

        description = data.get("description") or ""
        return {
            "kind": "artist",
            "id": browse_id,
            "name": data.get("name"),
            "title": data.get("name"),
            "subtitle": data.get("subscribers") or data.get("monthlyListeners"),
            "subscribers": data.get("subscribers"),
            "monthlyListeners": data.get("monthlyListeners"),
            "description": description,
            "art": art(data.get("thumbnails")),
            "sections": sections,
        }

    return cached(1800, f"artist:{browse_id}", lambda: safe(build))


@app.get("/playlist/{playlist_id}")
def playlist(playlist_id: str, limit: int = 200):
    def build():
        data = yt().get_playlist(playlist_id, limit=limit)
        meta = {
            "id": data.get("id") or playlist_id,
            "year": data.get("year"),
            "art": art(data.get("thumbnails")),
        }
        tracks = []
        for item in data.get("tracks", []):
            track = norm_track(item, meta)
            if track:
                tracks.append(track)
        author = data.get("author") or {}
        if isinstance(author, dict):
            author = author.get("name")
        return {
            "kind": "playlist",
            "id": data.get("id") or playlist_id,
            "title": data.get("title"),
            "subtitle": author,
            "author": author,
            "description": data.get("description"),
            "art": art(data.get("thumbnails")),
            "year": data.get("year"),
            "trackCount": data.get("trackCount") or len(tracks),
            "durationSeconds": data.get("duration_seconds"),
            "tracks": tracks,
        }

    return cached(900, f"playlist:{playlist_id}:{limit}", lambda: safe(build))


@app.get("/upnext")
def upnext(video_id: str, limit: int = 25):
    def build():
        data = yt().get_watch_playlist(videoId=video_id, limit=limit)
        tracks = []
        for item in data.get("tracks", []):
            track = norm_track(item)
            if track:
                tracks.append(track)
        return {
            "tracks": tracks,
            "lyricsId": data.get("lyrics"),
        }

    return cached(900, f"upnext:{video_id}:{limit}", lambda: safe(build))


@app.get("/lyrics/{browse_id}")
def lyrics(browse_id: str):
    def build():
        data = yt().get_lyrics(browse_id)
        return {
            "lyrics": data.get("lyrics") or "",
            "source": data.get("source"),
            "hasTimestamps": data.get("hasTimestamps", False),
        }

    return cached(86400, f"lyrics:{browse_id}", lambda: safe(build))


@app.get("/moods")
def moods():
    def build():
        raw = yt().get_mood_categories()
        return {
            "categories": [
                {"title": title, "items": [{"title": i["title"], "params": i["params"]} for i in items]}
                for title, items in raw.items()
            ]
        }

    return cached(86400, "moods", lambda: safe(build))


@app.get("/moods/{params}")
def mood_playlists(params: str, limit: int = 16):
    def build():
        raw = yt().get_mood_playlists(params)
        items = [norm_playlist(p) for p in raw]
        return {"items": [i for i in items if i][:limit]}

    return cached(3600, f"mood:{params}:{limit}", lambda: safe(build))


@app.get("/charts")
def charts(country: str = "IN"):
    def build():
        data = yt().get_charts(country=country)
        sections = []
        for key, title in (
            ("videos", "Top 20 charts"),
            ("languages", "Top charts by language"),
        ):
            items = data.get(key) or []
            section = section_from_items(title, items, limit=20)
            if section:
                sections.append(section)
        artists = data.get("artists") or []
        artist_items = [norm_artist(a) for a in artists]
        artist_items = [a for a in artist_items if a]
        if artist_items:
            sections.append({"title": "Top artists", "items": artist_items[:12]})
        return {"country": country, "sections": sections}

    return cached(3600, f"charts:{country}", lambda: safe(build))


@app.get("/explore")
def explore():
    def build():
        data = yt().get_explore()
        sections = []
        for key, title in (
            ("new_releases", "New releases"),
            ("trending", "Trending"),
            ("moods_and_genres", "Moods & genres"),
            ("new_videos", "New videos"),
        ):
            items = data.get(key)
            if not isinstance(items, list):
                continue
            section = section_from_items(title, items, limit=14)
            if section:
                sections.append(section)
        return {"sections": sections}

    return cached(1800, "explore", lambda: safe(build))
