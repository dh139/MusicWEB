import express from "express";
import * as ytm from "../services/ytmusic.js";

const router = express.Router();

const wrap = (handler) => async (req, res, next) => {
  try {
    const data = await handler(req);
    res.set("Cache-Control", "private, max-age=60");
    res.json(data);
  } catch (err) {
    err.status = err.status || 502;
    next(err);
  }
};

router.get("/home", wrap(() => ytm.getHome()));
router.get("/explore", wrap(() => ytm.getExplore()));
router.get("/charts", wrap((req) => ytm.getCharts(req.query.country || "IN")));
router.get("/moods", wrap(() => ytm.getMoods()));
router.get(
  "/mood/:params",
  wrap((req) => ytm.getMoodPlaylists(req.params.params, Number(req.query.limit) || 16))
);

router.get(
  "/search",
  wrap((req) => {
    const q = String(req.query.q || "").trim();
    if (!q) {
      const err = new Error("Query 'q' is required.");
      err.status = 400;
      throw err;
    }
    return ytm.search(q, req.query.filter || null, Number(req.query.limit) || 20);
  })
);

router.get(
  "/suggest",
  wrap((req) => {
    const q = String(req.query.q || "").trim();
    if (!q) return { items: [] };
    return ytm.suggest(q);
  })
);

router.get("/track/:id", wrap((req) => ytm.getSong(req.params.id)));
router.get("/album/:id", wrap((req) => ytm.getAlbum(req.params.id)));
router.get("/artist/:id", wrap((req) => ytm.getArtist(req.params.id)));
router.get(
  "/playlist/:id",
  wrap((req) => ytm.getPlaylist(req.params.id, Number(req.query.limit) || 200))
);
router.get(
  "/upnext",
  wrap((req) => ytm.getUpNext(String(req.query.videoId || ""), Number(req.query.limit) || 25))
);
router.get("/lyrics/:id", wrap((req) => ytm.getLyrics(req.params.id)));

export default router;
