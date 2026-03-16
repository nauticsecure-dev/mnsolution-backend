import { getDb } from "./db.js";

async function migrate() {
  const db = await getDb();

  // Tenants
  await db.exec(`
    CREATE TABLE IF NOT EXISTS tenants (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Users
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      email TEXT NOT NULL,
      password TEXT NOT NULL,
      name TEXT,
      role TEXT NOT NULL DEFAULT 'Member',
      avatar_url TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(tenant_id, email)
    );
  `);

  // Tasks
  await db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT DEFAULT 'todo',
      priority INTEGER DEFAULT 3,
      assignee_id TEXT,
      deadline TEXT,
      labels TEXT,
      attachments TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Outbox
  await db.exec(`
    CREATE TABLE IF NOT EXISTS outbox (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      record_type TEXT NOT NULL,
      record_id TEXT NOT NULL,
      operation TEXT NOT NULL,
      payload TEXT,
      status TEXT DEFAULT 'pending',
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Outbox
  await db.exec(`
    CREATE TABLE IF NOT EXISTS emails (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        task_id TEXT,               -- optional link to a task
        thread_id TEXT,             -- normalized thread ID
        message_id TEXT UNIQUE,
        subject TEXT,
        from_email TEXT,
        to_email TEXT,
        cc TEXT,
        bcc TEXT,
        body TEXT,
        date_sent TEXT,
        is_read INTEGER DEFAULT 0,
        attachments TEXT,           -- JSON array of attachment metadata
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Outbox
  await db.exec(`
    CREATE TABLE IF NOT EXISTS email_threads (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    subject TEXT,
    last_updated TEXT
    );
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS mail_account_settings (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL UNIQUE,
      user_id TEXT,
      email TEXT NOT NULL,
      imap_host TEXT NOT NULL,
      imap_port INTEGER NOT NULL,
      imap_tls INTEGER DEFAULT 1,
      imap_password_encrypted TEXT,
      smtp_host TEXT NOT NULL,
      smtp_port INTEGER NOT NULL,
      smtp_tls INTEGER DEFAULT 1,
      smtp_security_mode TEXT DEFAULT 'starttls',
      smtp_password_encrypted TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
  `);

  await db.exec(`
    ALTER TABLE mail_account_settings
    ADD COLUMN smtp_security_mode TEXT DEFAULT 'starttls';
  `).catch(() => {});

  console.log("Migration completed.");
  process.exit(0);
}

migrate().catch((err) => {
  console.error(err);
  process.exit(1);
});
