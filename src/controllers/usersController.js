import { getDb } from "../database/db.js";
import { v4 as uuidv4 } from "uuid";
import path from "path";
import fs from "fs";
import bcrypt from "bcryptjs";

// create user
export async function createUser(req, res) {
  try {
    const { name, email, password } = req.body;
    const id = uuidv4();
    const db = await getDb();

    await db.run(
      "INSERT INTO users (id, name, email, password) VALUES (?, ?, ?, ?)",
      [id, name, email, password]
    );

    res.json({ success: true, id });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

// get all users
export async function getUsers(req, res) {
  try {
    const db = await getDb();
    const users = await db.all(
      "SELECT id, name, email, role, created_at FROM users"
    );
    res.json({ success: true, users });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

// Get user by ID
export async function getUserById(req, res) {
  try {
    const { id } = req.params;
    const db = await getDb();
    
    // Check if user is requesting their own profile or is admin
    if (req.user.id !== id && req.user.role !== 'Admin') {
      return res.status(403).json({ success: false, error: 'Unauthorized' });
    }

    const user = await db.get(
      "SELECT id, name, email, role, avatar_url, created_at FROM users WHERE id = ?",
      [id]
    );

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    res.json(user);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

// Update user profile
export async function updateUser(req, res) {
  try {
    const { id } = req.params;
    const { name, email, avatarUrl } = req.body;
    const db = await getDb();

    // Check if user is updating their own profile or is admin
    if (req.user.id !== id && req.user.role !== 'Admin') {
      return res.status(403).json({ success: false, error: 'Unauthorized' });
    }

    const updates = [];
    const values = [];

    if (name !== undefined) {
      updates.push("name = ?");
      values.push(name);
    }
    if (email !== undefined) {
      updates.push("email = ?");
      values.push(email);
    }
    if (avatarUrl !== undefined) {
      updates.push("avatar_url = ?");
      values.push(avatarUrl);
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, error: 'No fields to update' });
    }

    values.push(id);
    await db.run(
      `UPDATE users SET ${updates.join(", ")} WHERE id = ?`,
      values
    );

    const updatedUser = await db.get(
      "SELECT id, name, email, role, avatar_url, created_at FROM users WHERE id = ?",
      [id]
    );

    res.json(updatedUser);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

// Upload avatar
export async function uploadAvatar(req, res) {
  try {
    const { id } = req.params;
    const db = await getDb();

    // Check if user is uploading their own avatar or is admin
    if (req.user.id !== id && req.user.role !== 'Admin') {
      return res.status(403).json({ success: false, error: 'Unauthorized' });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }

    // Move file to permanent location with unique name
    const fileExt = path.extname(req.file.originalname);
    const fileName = `${id}-${Date.now()}${fileExt}`;
    const uploadsDir = path.join(process.cwd(), 'uploads', 'avatars');
    
    // Create directory if it doesn't exist
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const filePath = path.join(uploadsDir, fileName);
    fs.renameSync(req.file.path, filePath);

    // Update user's avatar_url
    const avatarUrl = `/uploads/avatars/${fileName}`;
    await db.run(
      "UPDATE users SET avatar_url = ? WHERE id = ?",
      [avatarUrl, id]
    );

    res.json({ avatarUrl });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

// Change password
export async function changePassword(req, res) {
  try {
    const { id } = req.params;
    const { currentPassword, newPassword } = req.body;
    const db = await getDb();

    // Check if user is changing their own password or is admin
    if (req.user.id !== id && req.user.role !== 'Admin') {
      return res.status(403).json({ success: false, error: 'Unauthorized' });
    }

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, error: 'Current and new password required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, error: 'New password must be at least 6 characters' });
    }

    // Get current user with password
    const user = await db.get(
      "SELECT id, password FROM users WHERE id = ?",
      [id]
    );

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    // Verify current password
    const passwordMatch = await bcrypt.compare(currentPassword, user.password);
    if (!passwordMatch) {
      return res.status(401).json({ success: false, error: 'Current password is incorrect' });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    await db.run(
      "UPDATE users SET password = ? WHERE id = ?",
      [hashedPassword, id]
    );

    res.json({ success: true, message: 'Password changed successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}
