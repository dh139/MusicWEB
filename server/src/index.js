import "dotenv/config";
import dns from "node:dns";
import net from "node:net";
import path from "node:path";

dns.setDefaultResultOrder("ipv4first");
net.setDefaultAutoSelectFamily(false);
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import { connectDB } from "./db.js";
import authRoutes from "./routes/auth.js";
import musicRoutes from "./routes/music.js";
import libraryRoutes from "./routes/library.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN?.split(",") || true,
    credentials: false,
  })
);
app.use(express.json({ limit: "256kb" }));

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "rasa-server", uptime: process.uptime() });
});

app.use("/api/auth", authRoutes);
app.use("/api/music", musicRoutes);
app.use("/api/library", libraryRoutes);

/* Serve the built client when it exists (single-service deploy). */
const clientDist = path.resolve(__dirname, "../../client/dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^\/(?!api).*/, (req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

app.use((req, res) => {
  res.status(404).json({ error: "Not found." });
});

app.use((err, req, res, next) => {
  const cause = err.cause?.code || err.cause?.message || "";
  const detail = cause ? `${err.message} (${cause})` : err.message;
  console.error(`[error] ${req.method} ${req.originalUrl} →`, detail);
  if (res.headersSent) return next(err);
  res.status(err.status || 500).json({ error: detail || "Something went wrong." });
});

async function start() {
  try {
    await connectDB();
  } catch (err) {
    console.error("[db] MongoDB connection failed — library features will be unavailable.");
    console.error(`      ${err.message}`);
  }
  app.listen(PORT, () => console.log(`[api] http://localhost:${PORT}`));
}

start();
