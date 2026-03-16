import { getDb } from "../database/db.js";

export const TaskModel = {
  async create(task) {
    const db = await getDb();
    await db.run(
      `INSERT INTO tasks (id, tenant_id, title, description, status, priority, assignee_id, deadline, labels, attachments, project_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        task.id,
        task.tenant_id,
        task.title,
        task.description || null,
        task.status || "todo",
        task.priority || 3,
        task.assignee_id || null,
        task.deadline || null,
        task.labels || null,
        task.attachments || null,
        task.project_id || null,
      ]
    );
    return this.findById(task.id);
  },

  async update(id, tenant_id, changes) {
    const db = await getDb();
    const now = new Date().toISOString();
    await db.run(
      `UPDATE tasks SET title = COALESCE(?, title), description = COALESCE(?, description), status = COALESCE(?, status), priority = COALESCE(?, priority), assignee_id = COALESCE(?, assignee_id), deadline = COALESCE(?, deadline), labels = COALESCE(?, labels), attachments = COALESCE(?, attachments), project_id = COALESCE(?, project_id), updated_at = ? WHERE id = ? AND tenant_id = ?`,
      [
        changes.title,
        changes.description,
        changes.status,
        changes.priority,
        changes.assignee_id,
        changes.deadline,
        changes.labels,
        changes.attachments,
        changes.project_id,
        now,
        id,
        tenant_id,
      ]
    );
    return this.findById(id);
  },

  async findAll(tenant_id) {
    const db = await getDb();
    return db.all(
      `SELECT * FROM tasks WHERE tenant_id = ? ORDER BY updated_at DESC`,
      [tenant_id]
    );
  },

  async findById(id) {
    const db = await getDb();
    return db.get(`SELECT * FROM tasks WHERE id = ?`, [id]);
  },
};
