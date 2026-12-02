import express from "express";
import Like from "../models/Like.js";
import History from "../models/History.js";
import Playlist from "../models/Playlist.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth);

const cleanTrack = (input = {}) => ({
  id: String(input.id || input.videoId || "").slice(0, 40),
  title: String(input.title || "Unknown track").slice(0, 200),
  artists: Array.isArray(input.artists)
    ? input.artists.slice(0, 8).map((a) => ({ name: String(a?.name || "").slice(0, 120), id: a?.id || null }))
    : [],
  album: input.album ? String(input.album).slice(0, 200) : null,
  albumId: input.albumId || null,
  art: {
    small: input.art?.small || null,
    medium: input.art?.medium || null,
    large: input.art?.large || null,
  },
  duration: String(input.duration || "").slice(0, 12),
  durationSeconds: Number(input.durationSeconds) || 0,
  year: input.year || null,
  explicit: Boolean(input.explicit),
});

/* ----------------------------- overview ----------------------------- */
router.get("/", async (req, res, next) => {
  try {
    const [likes, playlists, recent] = await Promise.all([
      Like.find({ user: req.userId }).sort({ createdAt: -1 }).lean(),
      Playlist.find({ user: req.userId }).sort({ updatedAt: -1 }).lean(),
      History.find({ user: req.userId }).sort({ lastPlayedAt: -1 }).limit(20).lean(),
    ]);
    res.json({
      likes: likes.map((l) => l.track),
      playlists: playlists.map((p) => ({
        id: p._id,
        name: p.name,
        description: p.description,
        trackCount: p.tracks.length,
        art: p.tracks[0]?.art || null,
        updatedAt: p.updatedAt,
      })),
      recent: recent.map((h) => h.track),
    });
  } catch (err) {
    next(err);
  }
});

/* ------------------------------- likes ------------------------------ */
router.get("/likes", async (req, res, next) => {
  try {
    const likes = await Like.find({ user: req.userId }).sort({ createdAt: -1 }).lean();
    res.json({ tracks: likes.map((l) => l.track) });
  } catch (err) {
    next(err);
  }
});

router.post("/likes", async (req, res, next) => {
  try {
    const track = cleanTrack(req.body?.track);
    if (!track.id) return res.status(400).json({ error: "A track id is required." });

    const existing = await Like.findOne({ user: req.userId, "track.id": track.id });
    if (existing) {
      await existing.deleteOne();
      return res.json({ liked: false });
    }
    await Like.create({ user: req.userId, track });
    return res.status(201).json({ liked: true });
  } catch (err) {
    next(err);
  }
});

/* ------------------------------ history ----------------------------- */
router.get("/recent", async (req, res, next) => {
  try {
    const rows = await History.find({ user: req.userId }).sort({ lastPlayedAt: -1 }).limit(30).lean();
    res.json({ tracks: rows.map((r) => r.track) });
  } catch (err) {
    next(err);
  }
});

router.post("/recent", async (req, res, next) => {
  try {
    const track = cleanTrack(req.body?.track);
    if (!track.id) return res.status(400).json({ error: "A track id is required." });
    await History.findOneAndUpdate(
      { user: req.userId, "track.id": track.id },
      { $set: { track, lastPlayedAt: new Date() }, $inc: { playCount: 1 } },
      { upsert: true }
    );
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

/* ----------------------------- playlists ---------------------------- */
router.get("/playlists", async (req, res, next) => {
  try {
    const playlists = await Playlist.find({ user: req.userId }).sort({ updatedAt: -1 }).lean();
    res.json({
      playlists: playlists.map((p) => ({
        id: p._id,
        name: p.name,
        description: p.description,
        trackCount: p.tracks.length,
        art: p.tracks[0]?.art || null,
        updatedAt: p.updatedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/playlists", async (req, res, next) => {
  try {
    const name = String(req.body?.name || "").trim();
    if (!name) return res.status(400).json({ error: "Give your playlist a name." });
    const playlist = await Playlist.create({
      user: req.userId,
      name: name.slice(0, 80),
      description: String(req.body?.description || "").slice(0, 300),
    });
    res.status(201).json({
      playlist: { id: playlist._id, name: playlist.name, description: playlist.description, tracks: [] },
    });
  } catch (err) {
    next(err);
  }
});

router.get("/playlists/:id", async (req, res, next) => {
  try {
    const playlist = await Playlist.findOne({ _id: req.params.id, user: req.userId }).lean();
    if (!playlist) return res.status(404).json({ error: "Playlist not found." });
    res.json({
      id: playlist._id,
      name: playlist.name,
      description: playlist.description,
      tracks: playlist.tracks,
      updatedAt: playlist.updatedAt,
    });
  } catch (err) {
    next(err);
  }
});

router.patch("/playlists/:id", async (req, res, next) => {
  try {
    const update = {};
    if (typeof req.body?.name === "string") update.name = req.body.name.trim().slice(0, 80);
    if (typeof req.body?.description === "string") update.description = req.body.description.slice(0, 300);
    const playlist = await Playlist.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      { $set: update },
      { new: true }
    ).lean();
    if (!playlist) return res.status(404).json({ error: "Playlist not found." });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.delete("/playlists/:id", async (req, res, next) => {
  try {
    const result = await Playlist.deleteOne({ _id: req.params.id, user: req.userId });
    if (!result.deletedCount) return res.status(404).json({ error: "Playlist not found." });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

router.post("/playlists/:id/tracks", async (req, res, next) => {
  try {
    const track = cleanTrack(req.body?.track);
    if (!track.id) return res.status(400).json({ error: "A track id is required." });
    const playlist = await Playlist.findOne({ _id: req.params.id, user: req.userId });
    if (!playlist) return res.status(404).json({ error: "Playlist not found." });
    if (playlist.tracks.some((t) => t.id === track.id)) {
      return res.status(409).json({ error: "This song is already in the playlist." });
    }
    playlist.tracks.push(track);
    await playlist.save();
    res.status(201).json({ trackCount: playlist.tracks.length });
  } catch (err) {
    next(err);
  }
});

router.delete("/playlists/:id/tracks/:trackId", async (req, res, next) => {
  try {
    const playlist = await Playlist.findOne({ _id: req.params.id, user: req.userId });
    if (!playlist) return res.status(404).json({ error: "Playlist not found." });
    playlist.tracks = playlist.tracks.filter((t) => t.id !== req.params.trackId);
    await playlist.save();
    res.json({ trackCount: playlist.tracks.length });
  } catch (err) {
    next(err);
  }
});

export default router;
