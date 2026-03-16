import express from "express";
import {
  sendEmail,
  fetchEmails,
  testMailConnection,
} from "../services/emailService.js";
import {
  getMailAccountSettings,
  saveMailAccountSettings,
} from "../services/mailAccountService.js";

const router = express.Router();

function getContext(req) {
  if (req.user?.tenant_id) {
    return {
      tenant_id: req.user.tenant_id,
      user_id: req.user.id,
    };
  }

  const tenant_id = req.body?.tenant_id || req.query?.tenant_id;
  const user_id = req.body?.user_id || req.query?.user_id || null;

  if (!tenant_id) {
    return null;
  }

  return { tenant_id, user_id };
}

router.get("/settings", async (req, res) => {
  const context = getContext(req);
  if (!context) {
    return res.status(400).json({ message: "Missing tenant context" });
  }

  const settings = await getMailAccountSettings(context.tenant_id);
  return res.json(settings || null);
});

router.put("/settings", async (req, res) => {
  const context = getContext(req);
  if (!context) {
    return res.status(400).json({ message: "Missing tenant context" });
  }

  const settings = await saveMailAccountSettings({
    tenant_id: context.tenant_id,
    user_id: context.user_id,
    settings: req.body,
  });

  return res.json(settings);
});

router.post("/settings/test", async (req, res) => {
  try {
    await testMailConnection(req.body);
    return res.json({ success: true, message: "Connection successful" });
  } catch (error) {
    return res.status(400).json({
      success: false,
      stage: error.stage || "unknown",
      reason: error.reason || "unknown",
      message: error.message || "Mail connection test failed",
    });
  }
});

router.post("/send", async (req, res) => {
  try {
    const context = getContext(req);
    if (!context) {
      return res.status(400).json({ message: "Missing tenant context" });
    }

    const result = await sendEmail({
      tenant_id: context.tenant_id,
      ...req.body,
    });
    return res.json(result);
  } catch (error) {
    return res.status(400).json({ message: error.message || "Failed to send email" });
  }
});

router.post("/fetch", async (req, res) => {
  try {
    const context = getContext(req);
    if (!context) {
      return res.status(400).json({ message: "Missing tenant context" });
    }

    const result = await fetchEmails({
      tenant_id: context.tenant_id,
      limit: req.body?.limit || 20,
    });
    return res.json(result);
  } catch (error) {
    return res.status(400).json({
      message: error.message || "Failed to fetch emails",
      stage: error.stage || "unknown",
      reason: error.reason || "unknown",
    });
  }
});

export default router;
