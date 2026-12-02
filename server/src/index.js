import "dotenv/config";
import dns from "node:dns";
import net from "node:net";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import musicRoutes from "./routes/music.js";

// Some hosts resolve YouTube slowly over IPv6; prefer IPv4 for predictable
// upstream connections.
dns.setDefaultResultOrder("ipv4first");
net.setDefaultAutoSelectFamily(false);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(",") : true,
    credentials: false,
    maxAge: 86400,
  })
);
app.use(express.json({ limit: "64kb" }));

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    service: "rasa-server",
    runtime: "node",
    uptime: Math.round(process.uptime()),
  });
});

app.use("/api/music", musicRoutes);

/* Serve the built client when it exists. This keeps a single-service local
   preview working while production serves the client from Vercel. */
const clientDist = path.resolve(__dirname, "../../client/dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { maxAge: "1h", index: false }));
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

app.listen(PORT, () => console.log(`[api] http://localhost:${PORT}`));
