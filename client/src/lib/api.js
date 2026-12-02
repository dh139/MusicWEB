const BASE = import.meta.env.VITE_API_URL || "/api";
const TOKEN_KEY = "rasa:token";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) =>
  token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY);

export async function api(path, { method = "GET", body, signal } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    throw new ApiError("Can't reach the music service. Check your connection.", 0);
  }

  if (response.status === 204) return null;

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new ApiError(data?.error || "Something went wrong. Try again.", response.status);
  }
  return data;
}

export const musicApi = {
  home: () => api("/music/home"),
  explore: () => api("/music/explore"),
  charts: (country = "IN") => api(`/music/charts?country=${country}`),
  moods: () => api("/music/moods"),
  mood: (params) => api(`/music/mood/${encodeURIComponent(params)}`),
  search: (q, filter = "", limit = 24) =>
    api(`/music/search?q=${encodeURIComponent(q)}${filter ? `&filter=${filter}` : ""}&limit=${limit}`),
  suggest: (q) => api(`/music/suggest?q=${encodeURIComponent(q)}`),
  album: (id) => api(`/music/album/${encodeURIComponent(id)}`),
  artist: (id) => api(`/music/artist/${encodeURIComponent(id)}`),
  playlist: (id) => api(`/music/playlist/${encodeURIComponent(id)}`),
  upnext: (videoId, limit = 25) => api(`/music/upnext?videoId=${encodeURIComponent(videoId)}&limit=${limit}`),
  lyrics: (id) => api(`/music/lyrics/${encodeURIComponent(id)}`),
};
