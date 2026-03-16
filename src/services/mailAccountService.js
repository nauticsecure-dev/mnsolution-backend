import crypto from "crypto";
import { v4 as uuidv4 } from "uuid";
import { getDb } from "../database/db.js";
import config from "../config.js";

const ALGORITHM = "aes-256-cbc";

function getKey() {
  return crypto
    .createHash("sha256")
    .update(config.MAIL_CONFIG_ENCRYPTION_KEY)
    .digest();
}

function encryptValue(value) {
  if (!value) return null;
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `${iv.toString("hex")}:${encrypted.toString("hex")}`;
}

function decryptValue(value) {
  if (!value) return null;
  const [ivHex, encryptedHex] = value.split(":");
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    getKey(),
    Buffer.from(ivHex, "hex")
  );
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

function normalizeSettings(row) {
  if (!row) return null;
  const smtpSecurityMode =
    row.smtp_security_mode ||
    (row.smtp_port === 465 ? "ssl_tls" : "starttls");
  return {
    email: row.email,
    imapHost: row.imap_host,
    imapPort: row.imap_port,
    imapTls: Boolean(row.imap_tls),
    smtpHost: row.smtp_host,
    smtpPort: row.smtp_port,
    smtpTls: Boolean(row.smtp_tls),
    smtpSecurityMode,
    enabled: Boolean(row.is_active),
    hasImapPassword: Boolean(row.imap_password_encrypted),
    hasSmtpPassword: Boolean(row.smtp_password_encrypted),
    updatedAt: row.updated_at,
  };
}

export async function getMailAccountSettings(tenant_id) {
  const db = await getDb();
  const row = await db.get(
    `SELECT * FROM mail_account_settings WHERE tenant_id = ?`,
    [tenant_id]
  );
  return normalizeSettings(row);
}

export async function getMailAccountSettingsForRuntime(tenant_id) {
  const db = await getDb();
  const row = await db.get(
    `SELECT * FROM mail_account_settings WHERE tenant_id = ? AND is_active = 1`,
    [tenant_id]
  );

  if (!row) return null;

  return {
    email: row.email,
    imapHost: row.imap_host,
    imapPort: row.imap_port,
    imapTls: Boolean(row.imap_tls),
    imapPassword: decryptValue(row.imap_password_encrypted),
    smtpHost: row.smtp_host,
    smtpPort: row.smtp_port,
    smtpTls: Boolean(row.smtp_tls),
    smtpSecurityMode:
      row.smtp_security_mode ||
      (row.smtp_port === 465 ? "ssl_tls" : "starttls"),
    smtpPassword: decryptValue(row.smtp_password_encrypted),
    enabled: Boolean(row.is_active),
  };
}

export async function saveMailAccountSettings({ tenant_id, user_id, settings }) {
  const db = await getDb();
  const existing = await db.get(
    `SELECT * FROM mail_account_settings WHERE tenant_id = ?`,
    [tenant_id]
  );

  const imapPasswordEncrypted =
    settings.imapPassword && settings.imapPassword.trim()
      ? encryptValue(settings.imapPassword)
      : existing?.imap_password_encrypted || null;
  const smtpPasswordEncrypted =
    settings.smtpPassword && settings.smtpPassword.trim()
      ? encryptValue(settings.smtpPassword)
      : existing?.smtp_password_encrypted || null;

  if (existing) {
    await db.run(
      `UPDATE mail_account_settings
       SET user_id = ?, email = ?, imap_host = ?, imap_port = ?, imap_tls = ?,
           imap_password_encrypted = ?, smtp_host = ?, smtp_port = ?, smtp_tls = ?, smtp_security_mode = ?,
           smtp_password_encrypted = ?, is_active = ?, updated_at = datetime('now')
       WHERE tenant_id = ?`,
      [
        user_id || existing.user_id,
        settings.email,
        settings.imapHost,
        settings.imapPort,
        settings.imapTls ? 1 : 0,
        imapPasswordEncrypted,
        settings.smtpHost,
        settings.smtpPort,
        settings.smtpTls ? 1 : 0,
        settings.smtpSecurityMode || "starttls",
        smtpPasswordEncrypted,
        settings.enabled ? 1 : 0,
        tenant_id,
      ]
    );
  } else {
    await db.run(
      `INSERT INTO mail_account_settings
       (id, tenant_id, user_id, email, imap_host, imap_port, imap_tls, imap_password_encrypted,
        smtp_host, smtp_port, smtp_tls, smtp_security_mode, smtp_password_encrypted, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uuidv4(),
        tenant_id,
        user_id || null,
        settings.email,
        settings.imapHost,
        settings.imapPort,
        settings.imapTls ? 1 : 0,
        imapPasswordEncrypted,
        settings.smtpHost,
        settings.smtpPort,
        settings.smtpTls ? 1 : 0,
        settings.smtpSecurityMode || "starttls",
        smtpPasswordEncrypted,
        settings.enabled ? 1 : 0,
      ]
    );
  }

  return getMailAccountSettings(tenant_id);
}
