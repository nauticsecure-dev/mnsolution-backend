import { getDb } from "../database/db.js";

export const UserModel = {
  async create(user) {
    const db = await getDb();
    await db.run(
      "INSERT INTO users (id, tenant_id, email, password, name, role) VALUES (?, ?, ?, ?, ?, ?)",
      [
        user.id,
        user.tenant_id,
        user.email,
        user.password,
        user.name || null,
        user.role || "Member",
      ]
    );
    return this.findById(user.id);
  },

  async findById(id) {
    const db = await getDb();
    return db.get(
      "SELECT id, tenant_id, email, name, role FROM users WHERE id = ?",
      [id]
    );
  },

  async findByEmail(tenant_id, email) {
    const db = await getDb();
    return db.get("SELECT * FROM users WHERE tenant_id = ? AND email = ?", [
      tenant_id,
      email,
    ]);
  },
};
