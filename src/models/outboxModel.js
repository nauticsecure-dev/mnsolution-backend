import { getDb } from "../database/db.js";

export const OutboxModel = {
  async enqueue(item) {
    const db = await getDb();
    await db.run(
      `INSERT INTO outbox (id, tenant_id, record_type, record_id, operation, payload, status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        item.id,
        item.tenant_id,
        item.record_type,
        item.record_id,
        item.operation,
        JSON.stringify(item.payload || {}),
        item.status || "pending",
      ]
    );
  },

  async getPending(limit = 50) {
    const db = await getDb();
    return db.all(
      `SELECT * FROM outbox WHERE status = 'pending' ORDER BY created_at ASC LIMIT ?`,
      [limit]
    );
  },

  async markDone(id) {
    const db = await getDb();
    await db.run(`UPDATE outbox SET status = 'done' WHERE id = ?`, [id]);
  },
};
