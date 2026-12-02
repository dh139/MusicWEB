import express from "express";

const router = express.Router();
const BASE = (process.env.YTM_SERVICE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

async function proxy(path, params = {}) {
  const url = new URL(BASE + path);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, value);
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    const text = await response.text();
    if (!response.ok) {
      let message = "Music service could not complete this request.";
      try {
        const parsed = JSON.parse(text);
        if (parsed.detail) message = parsed.detail;
      } catch {
        /* keep default */
      }
      const error = new Error(message);
      error.status = response.status === 502 ? 502 : 500;
      throw error;
    }
    return JSON.parse(text);
  } finally {
    clearTimeout(timeout);
  }
}

const wrap = (handler) => async (req, res, next) => {
  try {
    const data = await handler(req);
    res.set("Cache-Control", "private, max-age=60");
    res.json(data);
  } catch (err) {
    next(err);
  }
};

router.get("/home", wrap(() => proxy("/home")));
router.get("/explore", wrap(() => proxy("/explore")));
router.get("/charts", wrap((req) => proxy("/charts", { country: req.query.country || "IN" })));
router.get("/moods", wrap(() => proxy("/moods")));
router.get("/mood/:params", wrap((req) => proxy(`/moods/${encodeURIComponent(req.params.params)}`)));

router.get(
  "/search",
  wrap((req) =>
    proxy("/search", {
      q: req.query.q,
      filter: req.query.filter,
      limit: req.query.limit || 20,
    })
  )
);

router.get("/suggest", wrap((req) => proxy("/suggest", { q: req.query.q })));
router.get("/track/:id", wrap((req) => proxy(`/song/${encodeURIComponent(req.params.id)}`)));
router.get("/album/:id", wrap((req) => proxy(`/album/${encodeURIComponent(req.params.id)}`)));
router.get("/artist/:id", wrap((req) => proxy(`/artist/${encodeURIComponent(req.params.id)}`)));
router.get(
  "/playlist/:id",
  wrap((req) => proxy(`/playlist/${encodeURIComponent(req.params.id)}`, { limit: req.query.limit }))
);
router.get(
  "/upnext",
  wrap((req) =>
    proxy("/upnext", { video_id: req.query.videoId, limit: req.query.limit || 25 })
  )
);
router.get("/lyrics/:id", wrap((req) => proxy(`/lyrics/${encodeURIComponent(req.params.id)}`)));

export default router;
