import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import config from "../config.js";
import { UserModel } from "../models/userModel.js";
import { generateRecordId } from "../utils/id.js";

export const AuthController = {
  async register(req, res) {
    try {
      if (!req.body) {
        return res.status(400).json({ error: "Request body is required" });
      }
      
      const { tenant_id, email, password, name, role } = req.body;
      
      if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required" });
      }
      
      // Use provided tenant_id or default to 'default'
      const finalTenantId = tenant_id || 'default';
      
      const hashed = await bcrypt.hash(password, 10);
      const id = generateRecordId();
      await UserModel.create({ id, tenant_id: finalTenantId, email, password: hashed, name, role });
      
      // Return token for immediate login
      const token = jwt.sign({ sub: id, tenant_id: finalTenantId, role: role || 'Member' }, config.JWT_SECRET, { expiresIn: "7d" });
      
      res.json({ success: true, id, token });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  },

  async login(req, res) {
    try {
      if (!req.body) {
        return res.status(400).json({ error: "Request body is required" });
      }
      
      const { tenant_id, email, password } = req.body;
      
      if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required" });
      }
      
      // Use provided tenant_id or default to 'default'
      const finalTenantId = tenant_id || 'default';
      
      const user = await UserModel.findByEmail(finalTenantId, email);
      if (!user) return res.status(401).json({ error: "Invalid credentials" });
      const ok = await bcrypt.compare(password, user.password);
      if (!ok) return res.status(401).json({ error: "Invalid credentials" });

      const token = jwt.sign({ sub: user.id, tenant_id: user.tenant_id, role: user.role }, config.JWT_SECRET, { expiresIn: "7d" });
      res.json({ token });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
};
