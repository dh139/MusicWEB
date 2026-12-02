import { Innertube, Log } from "youtubei.js";

Log.setLevel(Log.Level.NONE);

// --------------------------------------------------------------------------- //
// Innertube singleton
// --------------------------------------------------------------------------- //
let ytPromise = null;

async function getYT() {
  if (!ytPromise) {
    ytPromise = Innertube.create({ generate_session_locally: true }).catch((err) => {
      ytPromise = null;
      throw err;
    });
  }
  return ytPromise;
}

// --------------------------------------------------------------------------- //
// Tiny TTL cache (mirrors ytmusic-service)
// --------------------------------------------------------------------------- //
const cache = new Map();
const CACHE_MAX = 500;

async function cached(ttlSeconds, key, producer) {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && now - hit.ts < ttlSeconds * 1000) {
    return hit.value;
  }
  const value = await producer();
  if (cache.size >= CACHE_MAX) {
    let removed = 0;
    for (const k of cache.keys()) {
      cache.delete(k);
      if (++removed >= 100) break;
    }
  }
  cache.set(key, { ts: now, value });
  return value;
}

// --------------------------------------------------------------------------- //
// Helpers
// --------------------------------------------------------------------------- //
function textOf(val) {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (typeof val.text === "string") return val.text;
  if (Array.isArray(val.runs)) return val.runs.map((r) => r.text || "").join("");
  if (typeof val.toString === "function") {
    const s = val.toString();
    return s === "[object Object]" ? "" : s;
  }
  return "";
}

function getThumbArray(thumbs) {
  if (!thumbs) return [];
  if (Array.isArray(thumbs)) return thumbs;
  if (Array.isArray(thumbs.contents)) return thumbs.contents;
  if (Array.isArray(thumbs.thumbnails)) return thumbs.thumbnails;
  return [];
}

function art(thumbs) {
  const list = getThumbArray(thumbs).filter((t) => t && t.url);
  if (!list.length) return { small: null, medium: null, large: null };
  const ordered = [...list].sort((a, b) => (a.width || 0) - (b.width || 0));
  const pick = (size) => {
    for (const t of ordered) {
      if ((t.width || 0) >= size) return t.url;
    }
    return ordered[ordered.length - 1].url;
  };
  return { small: pick(120), medium: pick(320), large: pick(640) };
}

function parseDuration(text) {
  if (!text || typeof text !== "string") return 0;
  const parts = text.trim().split(":").map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function normArtists(value) {
  if (!value) return [];
  if (typeof value === "string") return [{ name: value, id: null }];
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const item of value) {
    if (typeof item === "string") {
      out.push({ name: item, id: null });
    } else if (item && typeof item === "object") {
      const name = item.name || textOf(item.title) || textOf(item);
      if (name) {
        out.push({
          name,
          id:
            item.channel_id ||
            item.id ||
            item.browseId ||
            item.endpoint?.payload?.browseId ||
            null,
        });
      }
    }
  }
  return out;
}

function extractEndpointInfo(item) {
  const ep = item?.endpoint || item?.navigationEndpoint || item?.title?.runs?.[0]?.endpoint;
  const browseId = ep?.payload?.browseId || ep?.browseEndpoint?.browseId || null;
  const videoId = ep?.payload?.videoId || ep?.watchEndpoint?.videoId || null;
  const pageType =
    ep?.payload?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig
      ?.pageType ||
    ep?.browseEndpoint?.browseEndpointContextSupportedConfigs
      ?.browseEndpointContextMusicConfig?.pageType ||
    "";
  return { browseId, videoId, pageType };
}

function normTrack(raw, albumMeta = null) {
  if (!raw || typeof raw !== "object") return null;
  const epInfo = extractEndpointInfo(raw);
  const videoId = raw.video_id || raw.videoId || (raw.id && !raw.id.startsWith("MPRE") && !raw.id.startsWith("VL") && !raw.id.startsWith("PL") && !raw.id.startsWith("UC") ? raw.id : null) || epInfo.videoId;
  if (!videoId) return null;

  let albumName = null;
  let albumId = null;
  if (raw.album && typeof raw.album === "object") {
    albumName = raw.album.name || textOf(raw.album.title) || null;
    albumId = raw.album.id || raw.album.endpoint?.payload?.browseId || null;
  } else {
    albumName = raw.album || albumMeta?.title || null;
    albumId = albumMeta?.id || null;
  }

  let durationText = "";
  let durationSeconds = 0;
  if (raw.duration && typeof raw.duration === "object") {
    durationText = raw.duration.text || "";
    durationSeconds = raw.duration.seconds || parseDuration(durationText);
  } else if (typeof raw.duration === "string") {
    durationText = raw.duration;
    durationSeconds = parseDuration(durationText);
  } else if (typeof raw.duration_seconds === "number") {
    durationSeconds = raw.duration_seconds;
  }

  const thumbs = raw.thumbnails || raw.thumbnail;
  const thumbList = getThumbArray(thumbs);
  const maxWidth = Math.max(0, ...thumbList.map((t) => t.width || 0));
  let artSet = art(thumbs);
  if (albumMeta?.art?.medium) {
    artSet = albumMeta.art;
  } else if (maxWidth < 400) {
    artSet = {
      small: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
      medium: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
      large: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
    };
  }

  let artistValue = raw.artists || raw.authors;
  if ((!artistValue || !artistValue.length) && raw.author) {
    if (typeof raw.author === "string") {
      artistValue = [{ name: raw.author, id: null }];
    } else if (typeof raw.author === "object") {
      artistValue = [{ name: raw.author.name || textOf(raw.author), id: raw.author.channel_id || null }];
    }
  }
  if ((!artistValue || !artistValue.length) && raw.subtitle) {
    const sub = textOf(raw.subtitle);
    if (sub) {
      const parts = sub.split("•").map((s) => s.trim()).filter(Boolean);
      const first = parts[0];
      if (first && !/^\d[\d,.]*\s*(views|plays)/i.test(first)) {
        artistValue = [{ name: first, id: null }];
      }
    }
  }

  const isExplicit = Boolean(
    raw.isExplicit ||
      (Array.isArray(raw.badges) &&
        raw.badges.some((b) => /explicit/i.test(b?.label || b?.icon_type || "")))
  );

  return {
    id: videoId,
    title: textOf(raw.title) || raw.name || "Unknown track",
    artists: normArtists(artistValue),
    album: albumName,
    albumId,
    art: artSet,
    duration: durationText,
    durationSeconds,
    year: raw.year || albumMeta?.year || null,
    explicit: isExplicit,
    views: raw.views || null,
  };
}

function normAlbum(raw) {
  if (!raw || typeof raw !== "object") return null;
  const epInfo = extractEndpointInfo(raw);
  const browseId = raw.id || raw.browseId || epInfo.browseId;
  if (!browseId) return null;
  const artists = normArtists(raw.artists || raw.author ? (raw.artists || [raw.author]) : []);
  const sub = textOf(raw.subtitle);
  return {
    kind: "album",
    id: browseId,
    title: textOf(raw.title) || raw.name || "Untitled album",
    subtitle: artists.length ? artists.slice(0, 2).map((a) => a.name).join(", ") : sub,
    artists,
    art: art(raw.thumbnails || raw.thumbnail),
    year: raw.year || null,
    type: raw.type || null,
    explicit: Boolean(raw.isExplicit),
    trackCount: raw.trackCount || raw.item_count || null,
  };
}

function normPlaylist(raw) {
  if (!raw || typeof raw !== "object") return null;
  const epInfo = extractEndpointInfo(raw);
  const browseId = raw.id || raw.browseId || raw.playlistId || epInfo.browseId;
  if (!browseId) return null;
  const authorName =
    typeof raw.author === "string"
      ? raw.author
      : raw.author?.name || textOf(raw.author) || textOf(raw.subtitle) || "";
  return {
    kind: "playlist",
    id: browseId,
    title: textOf(raw.title) || raw.name || "Untitled playlist",
    subtitle: authorName,
    artists: authorName ? [{ name: authorName, id: null }] : [],
    art: art(raw.thumbnails || raw.thumbnail),
    year: raw.year || null,
    trackCount: raw.trackCount || raw.item_count || null,
  };
}

function normArtist(raw) {
  if (!raw || typeof raw !== "object") return null;
  const epInfo = extractEndpointInfo(raw);
  const browseId = raw.id || raw.browseId || epInfo.browseId;
  if (!browseId) return null;
  const name = raw.name || textOf(raw.title) || raw.artist;
  if (!name) return null;
  return {
    kind: "artist",
    id: browseId,
    title: name,
    subtitle: textOf(raw.subscribers) || "Artist",
    artists: [{ name, id: browseId }],
    art: art(raw.thumbnails || raw.thumbnail),
  };
}

function normGeneric(raw) {
  if (!raw || typeof raw !== "object") return null;
  const itemType = raw.item_type;
  const epInfo = extractEndpointInfo(raw);
  const id = raw.video_id || raw.id || epInfo.videoId || epInfo.browseId || "";

  if (itemType === "song" || itemType === "video" || raw.video_id || epInfo.videoId) {
    const track = normTrack(raw);
    return track ? { kind: "track", ...track } : null;
  }
  if (
    itemType === "artist" ||
    epInfo.pageType === "MUSIC_PAGE_TYPE_ARTIST" ||
    String(id).startsWith("UC")
  ) {
    return normArtist(raw);
  }
  if (
    itemType === "album" ||
    epInfo.pageType === "MUSIC_PAGE_TYPE_ALBUM" ||
    String(id).startsWith("MPRE")
  ) {
    return normAlbum(raw);
  }
  if (
    itemType === "playlist" ||
    epInfo.pageType === "MUSIC_PAGE_TYPE_PLAYLIST" ||
    String(id).startsWith("VL") ||
    String(id).startsWith("PL") ||
    String(id).startsWith("RDCLAK")
  ) {
    return normPlaylist(raw);
  }
  if (id) return normAlbum(raw);
  return null;
}

function sectionFromItems(title, rawItems, limit = 14) {
  const items = [];
  const seen = new Set();
  for (const raw of rawItems || []) {
    const item = normGeneric(raw);
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    items.push(item);
    if (items.length >= limit) break;
  }
  if (!items.length) return null;
  return { title, items };
}

// --------------------------------------------------------------------------- //
// Service methods
// --------------------------------------------------------------------------- //
export function getHome(limit = 12) {
  return cached(600, `home:${limit}`, async () => {
    const yt = await getYT();
    const feed = await yt.music.getHomeFeed();
    const out = [];
    let listenNow = [];
    for (const section of feed.sections || []) {
      const title = textOf(section.header?.title) || textOf(section.title) || "Made for you";
      const contents = section.contents || [];
      const normalised = sectionFromItems(title, contents, limit);
      if (!normalised) continue;
      if (!listenNow.length && normalised.items.every((i) => i.kind === "track")) {
        listenNow = normalised.items.slice(0, 8);
      }
      out.push(normalised);
    }
    return { listenNow, sections: out.slice(0, 8) };
  });
}

export function getExplore() {
  return cached(1800, "explore", async () => {
    const yt = await getYT();
    const data = await yt.music.getExplore();
    const sections = [];
    for (const section of data.sections || []) {
      const title = textOf(section.header?.title) || textOf(section.title);
      if (!title || /moods/i.test(title) || /episodes/i.test(title)) continue;
      const normalised = sectionFromItems(title, section.contents || [], 14);
      if (normalised) sections.push(normalised);
    }
    return { sections };
  });
}

function normRawRendererItem(entry) {
  if (!entry || typeof entry !== "object") return null;
  if (entry.musicTwoRowItemRenderer) {
    const r = entry.musicTwoRowItemRenderer;
    const ep = r.navigationEndpoint?.browseEndpoint || r.navigationEndpoint?.watchEndpoint;
    const browseId = ep?.browseId;
    const videoId = ep?.videoId;
    const thumbs = r.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
    const title = textOf(r.title);
    const subtitle = textOf(r.subtitle);
    if (videoId) {
      return normGeneric({
        item_type: "video",
        video_id: videoId,
        title,
        subtitle,
        thumbnails: thumbs,
      });
    }
    if (browseId) {
      const pageType =
        ep?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType || "";
      if (pageType === "MUSIC_PAGE_TYPE_ARTIST" || browseId.startsWith("UC")) {
        return normArtist({ id: browseId, name: title, subscribers: subtitle, thumbnails: thumbs });
      }
      if (pageType === "MUSIC_PAGE_TYPE_PLAYLIST" || browseId.startsWith("VL") || browseId.startsWith("PL")) {
        return normPlaylist({ id: browseId, title, subtitle, thumbnails: thumbs });
      }
      return normAlbum({ id: browseId, title, subtitle, thumbnails: thumbs });
    }
  }
  if (entry.musicResponsiveListItemRenderer) {
    const r = entry.musicResponsiveListItemRenderer;
    const thumbs = r.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
    const cols = r.flexColumns || [];
    const col0 = cols[0]?.musicResponsiveListItemFlexColumnRenderer?.text;
    const col1 = cols[1]?.musicResponsiveListItemFlexColumnRenderer?.text;
    const title = textOf(col0);
    const subtitle = textOf(col1);
    const videoId =
      r.playlistItemData?.videoId ||
      col0?.runs?.[0]?.navigationEndpoint?.watchEndpoint?.videoId ||
      r.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer
        ?.playNavigationEndpoint?.watchEndpoint?.videoId;
    const browseId =
      r.navigationEndpoint?.browseEndpoint?.browseId ||
      col0?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId;
    if (videoId) {
      return {
        kind: "track",
        ...normTrack({
          video_id: videoId,
          title,
          subtitle,
          thumbnails: thumbs,
        }),
      };
    }
    if (browseId) {
      if (browseId.startsWith("UC")) {
        return normArtist({ id: browseId, name: title, subscribers: subtitle, thumbnails: thumbs });
      }
      return normPlaylist({ id: browseId, title, subtitle, thumbnails: thumbs });
    }
  }
  return null;
}

export function getCharts(country = "IN") {
  return cached(3600, `charts:${country}`, async () => {
    const yt = await getYT();
    const res = await yt.actions.execute("/browse", {
      browseId: "FEmusic_charts",
      client: "YTMUSIC",
      formData: { selectedValues: [country] },
    });
    const contents =
      res.data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
        ?.sectionListRenderer?.contents || [];
    const sections = [];
    for (const block of contents) {
      const shelf = block.musicCarouselShelfRenderer || block.musicShelfRenderer;
      if (!shelf) continue;
      const title =
        textOf(shelf.header?.musicCarouselShelfBasicHeaderRenderer?.title) ||
        textOf(shelf.title) ||
        "Charts";
      const rawList = shelf.contents || [];
      const items = [];
      const seen = new Set();
      for (const entry of rawList) {
        const item = normRawRendererItem(entry);
        if (!item || !item.id || seen.has(item.id)) continue;
        seen.add(item.id);
        items.push(item);
        if (items.length >= 20) break;
      }
      if (items.length) sections.push({ title, items });
    }
    return { country, sections };
  });
}

export function getMoods() {
  return cached(86400, "moods", async () => {
    const yt = await getYT();
    const res = await yt.actions.execute("/browse", {
      browseId: "FEmusic_moods_and_genres",
      client: "YTMUSIC",
    });
    const contents =
      res.data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
        ?.sectionListRenderer?.contents || [];
    const categories = [];
    for (const block of contents) {
      const grid = block.gridRenderer;
      if (!grid) continue;
      const title = textOf(grid.header?.gridHeaderRenderer?.title) || "Moods";
      const items = [];
      for (const cell of grid.items || []) {
        const btn = cell.musicNavigationButtonRenderer;
        if (!btn) continue;
        const label = textOf(btn.buttonText);
        const params = btn.clickCommand?.browseEndpoint?.params;
        if (label && params) items.push({ title: label, params });
      }
      if (items.length) categories.push({ title, items });
    }
    return { categories };
  });
}

export function getMoodPlaylists(params, limit = 16) {
  return cached(3600, `mood:${params}:${limit}`, async () => {
    const yt = await getYT();
    const res = await yt.actions.execute("/browse", {
      browseId: "FEmusic_moods_and_genres_category",
      params,
      client: "YTMUSIC",
    });
    const contents =
      res.data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
        ?.sectionListRenderer?.contents || [];
    const items = [];
    const seen = new Set();
    for (const block of contents) {
      const list =
        block.gridRenderer?.items || block.musicCarouselShelfRenderer?.contents || [];
      for (const entry of list) {
        const item = normRawRendererItem(entry);
        if (!item || !item.id || seen.has(item.id)) continue;
        seen.add(item.id);
        items.push(item);
        if (items.length >= limit) break;
      }
      if (items.length >= limit) break;
    }
    return { items };
  });
}

const FILTER_MAP = {
  songs: "song",
  videos: "video",
  albums: "album",
  artists: "artist",
  playlists: "playlist",
  community_playlists: "playlist",
  featured_playlists: "playlist",
};

export function search(q, filter = null, limit = 20) {
  const mappedFilter = FILTER_MAP[filter] || undefined;
  return cached(300, `search:${q.toLowerCase()}:${mappedFilter || "all"}:${limit}`, async () => {
    const yt = await getYT();
    const res = await yt.music.search(q, mappedFilter ? { type: mappedFilter } : undefined);
    const items = [];
    const seen = new Set();
    for (const shelf of res.contents || []) {
      for (const raw of shelf.contents || []) {
        const item = normGeneric(raw);
        if (!item || !item.id || seen.has(item.id)) continue;
        seen.add(item.id);
        items.push(item);
        if (items.length >= limit) break;
      }
      if (items.length >= limit) break;
    }
    return { query: q, items };
  });
}

export function suggest(q) {
  return cached(600, `suggest:${q.toLowerCase()}`, async () => {
    try {
      const yt = await getYT();
      const sections = await yt.music.getSearchSuggestions(q);
      const items = [];
      for (const sec of sections || []) {
        for (const entry of sec.contents || []) {
          const text = textOf(entry.suggestion || entry.title || entry);
          if (text) items.push(text);
          if (items.length >= 8) break;
        }
        if (items.length >= 8) break;
      }
      return { items };
    } catch {
      return { items: [] };
    }
  });
}

export function getSong(videoId) {
  return cached(1800, `song:${videoId}`, async () => {
    const yt = await getYT();
    const info = await yt.music.getInfo(videoId);
    const details = info.basic_info || {};
    const status = info.playability_status?.status;
    const embeddable = info.playability_status?.playable_in_embed ?? true;
    return {
      id: videoId,
      title: details.title || null,
      durationSeconds: Number(details.duration || 0),
      views: details.view_count || null,
      playable: status === "OK",
      embeddable: Boolean(embeddable),
      streaming: Boolean(info.streaming_data),
    };
  });
}

export function getAlbum(browseId) {
  return cached(1800, `album:${browseId}`, async () => {
    const yt = await getYT();
    const data = await yt.music.getAlbum(browseId);
    const header = data.header || {};
    const albumArt = art(header.thumbnail || header.thumbnails);
    const title = textOf(header.title) || "Untitled album";
    const sub = textOf(header.subtitle);
    const yearMatch = sub.match(/\b(19|20)\d{2}\b/);
    const year = yearMatch ? yearMatch[0] : null;
    const artists = normArtists(header.strapline_text_one ? [textOf(header.strapline_text_one)] : []);
    const meta = { id: browseId, title, year, art: albumArt };

    const tracks = [];
    for (const raw of data.contents || []) {
      const t = normTrack(raw, meta);
      if (t) {
        t.trackNumber = tracks.length + 1;
        tracks.push(t);
      }
    }

    return {
      kind: "album",
      id: browseId,
      title,
      subtitle: artists.map((a) => a.name).join(", ") || sub,
      artists,
      art: albumArt,
      year,
      type: sub.split("•")[0]?.trim() || null,
      description: textOf(header.description) || null,
      trackCount: tracks.length,
      durationSeconds: tracks.reduce((acc, t) => acc + (t.durationSeconds || 0), 0),
      explicit: false,
      tracks,
    };
  });
}

export function getArtist(browseId) {
  return cached(1800, `artist:${browseId}`, async () => {
    const yt = await getYT();
    const data = await yt.music.getArtist(browseId);
    const header = data.header || {};
    const name = textOf(header.title) || "Artist";
    const subs = textOf(header.subscribers) || textOf(header.subscription_button?.subscribe_accessibility_label) || "";
    const sections = [];

    for (const sec of data.sections || []) {
      const title = textOf(sec.header?.title) || textOf(sec.title);
      if (!title) continue;
      const items = [];
      for (const raw of sec.contents || []) {
        const item = normGeneric(raw);
        if (item) items.push(item);
        if (items.length >= 12) break;
      }
      if (items.length) sections.push({ title, items, layout: "row" });
    }

    return {
      kind: "artist",
      id: browseId,
      name,
      title: name,
      subtitle: subs || null,
      subscribers: subs || null,
      monthlyListeners: null,
      description: textOf(header.description) || "",
      art: art(header.thumbnail || header.thumbnails),
      sections,
    };
  });
}

export function getPlaylist(playlistId, limit = 200) {
  return cached(900, `playlist:${playlistId}:${limit}`, async () => {
    const yt = await getYT();
    const cleanId = playlistId.startsWith("VL") ? playlistId.slice(2) : playlistId;
    const data = await yt.music.getPlaylist(cleanId);
    const header = data.header || {};
    const plArt = art(header.thumbnail || header.thumbnails);
    const author = textOf(header.strapline_text_one) || textOf(header.subtitle) || null;
    const meta = { id: playlistId, year: null, art: plArt };

    const tracks = [];
    for (const raw of data.items || data.contents || []) {
      const t = normTrack(raw, meta);
      if (t) {
        tracks.push(t);
        if (tracks.length >= limit) break;
      }
    }

    return {
      kind: "playlist",
      id: playlistId,
      title: textOf(header.title) || "Untitled playlist",
      subtitle: author,
      author,
      description: textOf(header.description) || null,
      art: plArt,
      year: null,
      trackCount: tracks.length,
      durationSeconds: tracks.reduce((acc, t) => acc + (t.durationSeconds || 0), 0),
      tracks,
    };
  });
}

export function getUpNext(videoId, limit = 25) {
  return cached(900, `upnext:${videoId}:${limit}`, async () => {
    const yt = await getYT();
    const data = await yt.music.getUpNext(videoId);
    const tracks = [];
    for (const raw of data.contents || []) {
      const t = normTrack(raw);
      if (t) {
        tracks.push(t);
        if (tracks.length >= limit) break;
      }
    }
    return {
      tracks,
      lyricsId: videoId,
    };
  });
}

export function getLyrics(id) {
  return cached(86400, `lyrics:${id}`, async () => {
    const yt = await getYT();
    const data = await yt.music.getLyrics(id);
    return {
      lyrics: textOf(data?.description) || "",
      source: textOf(data?.footer) || null,
      hasTimestamps: false,
    };
  });
}
