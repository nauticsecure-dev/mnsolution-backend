import nodemailer from "nodemailer";
import Imap from "imap-simple";
import { simpleParser } from "mailparser";
import { v4 as uuidv4 } from "uuid";
import { getDb } from "../database/db.js";
import {
  getMailAccountSettingsForRuntime,
} from "./mailAccountService.js";

const MAIL_TEST_TIMEOUT_MS = 10000;

function buildImapConfig(settings) {
  return {
    user: settings.email,
    password: settings.imapPassword,
    host: settings.imapHost,
    port: Number(settings.imapPort),
    tls: Boolean(settings.imapTls),
    authTimeout: MAIL_TEST_TIMEOUT_MS,
    connTimeout: MAIL_TEST_TIMEOUT_MS,
    tlsOptions: { rejectUnauthorized: false },
  };
}

function buildSmtpTransport(settings) {
  const smtpSecurityMode = settings.smtpSecurityMode || "starttls";
  const secure = smtpSecurityMode === "ssl_tls";

  return nodemailer.createTransport({
    host: settings.smtpHost,
    port: Number(settings.smtpPort),
    secure,
    requireTLS: smtpSecurityMode === "starttls",
    ignoreTLS: smtpSecurityMode === "none",
    connectionTimeout: MAIL_TEST_TIMEOUT_MS,
    greetingTimeout: MAIL_TEST_TIMEOUT_MS,
    socketTimeout: MAIL_TEST_TIMEOUT_MS,
    auth: {
      user: settings.email,
      pass: settings.smtpPassword,
    },
  });
}

function withTimeout(promise, timeoutMs, errorFactory) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(errorFactory()), timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
}

function buildMailStageError(stage, message, reason = "unknown") {
  const error = new Error(message);
  error.stage = stage;
  error.reason = reason;
  return error;
}

function normalizeMailError(stage, error, fallbackMessage) {
  if (error?.stage) {
    return error;
  }

  const code = error?.code || "";
  const message = error?.message || fallbackMessage;
  let reason = "unknown";

  if (message.toLowerCase().includes("timed out") || code === "ETIMEDOUT") {
    reason = "timeout";
  } else if (code === "EAUTH" || message.toLowerCase().includes("authentication")) {
    reason = "auth_failed";
  } else if (code === "ECONNREFUSED" || code === "ENOTFOUND") {
    reason = "connection_refused";
  } else if (message.toLowerCase().includes("tls") || message.toLowerCase().includes("ssl")) {
    reason = "tls_error";
  }

  return buildMailStageError(stage, message, reason);
}

function getSmtpFailureMessage(settings, error) {
  const baseMessage = error?.message || "SMTP connection failed";
  return `${baseMessage} (mode: ${settings.smtpSecurityMode || "starttls"}, port: ${settings.smtpPort})`;
}

function normalizeStoredEmail(row) {
  return {
    id: row.message_id || row.id,
    threadId: row.thread_id || row.message_id || row.id,
    from: row.from_email || "",
    to: row.to_email || "",
    subject: row.subject || "",
    preview: row.body || "",
    body: row.body || "",
    time: row.date_sent || row.created_at,
    unread: row.is_read === 0,
    starred: false,
    hasAttachment: false,
    labels: [],
  };
}

async function getStoredEmails(tenant_id, limit = 20) {
  const db = await getDb();
  const rows = await db.all(
    `SELECT * FROM emails WHERE tenant_id = ? ORDER BY date_sent DESC, created_at DESC LIMIT ?`,
    [tenant_id, limit]
  );
  return rows.map(normalizeStoredEmail);
}

export async function sendEmail({ tenant_id, to, subject, body, attachments = [] }) {
  const settings = await getMailAccountSettingsForRuntime(tenant_id);
  if (!settings) {
    throw new Error("Mail account is not configured");
  }

  if (!settings.smtpPassword) {
    throw new Error("SMTP password is not configured");
  }

  const transporter = buildSmtpTransport(settings);
  const mailOptions = {
    from: settings.email,
    to,
    subject,
    text: body,
    attachments,
  };

  const info = await transporter.sendMail(mailOptions);

  const emailId = uuidv4();
  const db = await getDb();
  await db.run(
    `INSERT INTO emails (id, tenant_id, thread_id, message_id, subject, from_email, to_email, body, date_sent, is_read)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      emailId,
      tenant_id,
      info.messageId || emailId,
      info.messageId || emailId,
      subject,
      settings.email,
      to,
      body,
      new Date().toISOString(),
    ]
  );

  return { success: true, message: "Email sent successfully" };
}

export async function fetchEmails({ tenant_id, limit = 20 }) {
  const settings = await getMailAccountSettingsForRuntime(tenant_id);
  if (!settings) {
    throw new Error("Mail account is not configured");
  }

  if (!settings.imapPassword) {
    throw new Error("IMAP password is not configured");
  }

  try {
    const db = await getDb();
    const connection = await Imap.connect({
      imap: buildImapConfig(settings),
      onError: (err) => console.error("IMAP error:", err),
    });

    try {
      await connection.openBox("INBOX");
      const messages = await connection.search(["ALL"], {
        bodies: [""],
        markSeen: false,
        struct: true,
      });

      const recentMessages = messages.slice(-limit);

      for (const msg of recentMessages) {
        const part = msg.parts.find((item) => item.which === "");
        if (!part?.body) continue;

        const parsed = await simpleParser(part.body);
        const messageId = parsed.messageId || `generated-${uuidv4()}`;
        const threadId = parsed.references || parsed.inReplyTo || messageId;
        const fromText = parsed.from?.text || "";
        const toText = parsed.to?.text || "";
        const bodyText = parsed.text || parsed.html || "";
        const sentAt = parsed.date ? parsed.date.toISOString() : new Date().toISOString();
        const isRead = Array.isArray(msg.attributes?.flags)
          ? msg.attributes.flags.includes("\\Seen")
          : false;

        const existing = await db.get(
          `SELECT id FROM emails WHERE message_id = ? AND tenant_id = ?`,
          [messageId, tenant_id]
        );

        if (existing) {
          await db.run(
            `UPDATE emails
             SET thread_id = ?, subject = ?, from_email = ?, to_email = ?, body = ?, date_sent = ?
             WHERE id = ?`,
            [threadId, parsed.subject || "", fromText, toText, bodyText, sentAt, existing.id]
          );
        } else {
          await db.run(
            `INSERT INTO emails (id, tenant_id, thread_id, message_id, subject, from_email, to_email, body, date_sent, is_read)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              uuidv4(),
              tenant_id,
              threadId,
              messageId,
              parsed.subject || "",
              fromText,
              toText,
              bodyText,
              sentAt,
              isRead ? 1 : 0,
            ]
          );
        }
      }
    } finally {
      await connection.end();
    }
  } catch (error) {
    const cachedEmails = await getStoredEmails(tenant_id, limit);
    if (cachedEmails.length > 0) {
      const normalized = normalizeMailError("imap", error, "Failed to sync inbox");
      return {
        emails: cachedEmails,
        syncError: {
          stage: normalized.stage || "imap",
          message: normalized.message,
          reason: normalized.reason || "unknown",
        },
      };
    }

    throw normalizeMailError("imap", error, "Failed to fetch emails");
  }

  return {
    emails: await getStoredEmails(tenant_id, limit),
    syncError: null,
  };
}

export async function testMailConnection(settings) {
  const transporter = buildSmtpTransport({
    ...settings,
    smtpPassword: settings.smtpPassword,
  });

  try {
    await withTimeout(
      transporter.verify(),
      MAIL_TEST_TIMEOUT_MS,
      () => buildMailStageError("smtp", "SMTP connection timed out", "timeout")
    );
  } catch (error) {
    console.error("SMTP test failed", {
      host: settings.smtpHost,
      port: settings.smtpPort,
      mode: settings.smtpSecurityMode || "starttls",
      error: error?.message,
      code: error?.code,
    });
    throw normalizeMailError("smtp", error, getSmtpFailureMessage(settings, error));
  }

  let connection;
  try {
    connection = await withTimeout(
      Imap.connect({
        imap: {
          user: settings.email,
          password: settings.imapPassword,
          host: settings.imapHost,
          port: Number(settings.imapPort),
          tls: Boolean(settings.imapTls),
          authTimeout: MAIL_TEST_TIMEOUT_MS,
          connTimeout: MAIL_TEST_TIMEOUT_MS,
          tlsOptions: { rejectUnauthorized: false },
        },
      }),
      MAIL_TEST_TIMEOUT_MS,
      () => buildMailStageError("imap", "IMAP connection timed out", "timeout")
    );

    await withTimeout(
      connection.openBox("INBOX"),
      MAIL_TEST_TIMEOUT_MS,
      () => buildMailStageError("imap", "IMAP inbox open timed out", "timeout")
    );
  } catch (error) {
    throw normalizeMailError("imap", error, "IMAP connection failed");
  } finally {
    if (connection) {
      await connection.end();
    }
  }

  return { success: true };
}
