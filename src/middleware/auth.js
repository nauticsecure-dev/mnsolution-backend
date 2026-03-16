import jwt from "jsonwebtoken";
import config from "../config.js";
import { getDb } from "../database/db.js";

export async function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer "))
    return res.status(401).json({ error: "Missing token" });
  const token = header.split(" ")[1];

  try {
    const payload = jwt.verify(token, config.JWT_SECRET);
    const db = await getDb();
    const user = await db.get(
      "SELECT id, tenant_id, email, role FROM users WHERE id = ?",
      [payload.sub]
    );
    if (!user) return res.status(401).json({ error: "Invalid token user" });
    req.user = user;
    next();
  } catch (err) {
    return res
      .status(401)
      .json({ error: "Invalid token", details: err.message });
  }
}

export default authMiddleware;
