import jwt from "jsonwebtoken";

const SECRET = process.env.JWT_SECRET || "rasa-dev-secret-change-me";

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), name: user.name }, SECRET, { expiresIn: "7d" });
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: "Sign in to continue." });
  }
  try {
    const payload = jwt.verify(token, SECRET);
    req.userId = payload.sub;
    next();
  } catch {
    return res.status(401).json({ error: "Session expired. Sign in again." });
  }
}
