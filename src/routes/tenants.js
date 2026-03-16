import { Router } from "express";
import { getDb } from "../database/db.js";
import { generateRecordId } from "../utils/id.js";

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Tenants
 *   description: Tenant management routes
 */

/**
 * @swagger
 * /tenants:
 *   post:
 *     summary: Create a new tenant
 *     tags: [Tenants]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: "Acme Corp"
 *     responses:
 *       201:
 *         description: Tenant created
 */
router.post("/", async (req, res) => {
  const id = generateRecordId();
  const { name } = req.body;
  const db = await getDb();
  await db.run("INSERT INTO tenants (id, name) VALUES (?, ?)", [id, name]);
  res.json({ id, name });
});

/**
 * @swagger
 * /tenants:
 *   get:
 *     summary: Get all tenants
 *     tags: [Tenants]
 *     responses:
 *       200:
 *         description: List of tenants
 */
router.get("/", async (req, res) => {
  const db = await getDb();
  const tenants = await db.all("SELECT * FROM tenants");
  res.json({ tenants });
});

export default router;
