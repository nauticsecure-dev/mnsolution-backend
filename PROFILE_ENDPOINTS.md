# Backend Changes Needed for User Profiles

## 1. Database Migration - Add avatar_url column

```sql
ALTER TABLE users ADD COLUMN avatar_url TEXT;
```

## 2. Update User Routes (src/routes/users.js)

```javascript
import { Router } from "express";
import { createUser, getUsers, getUserById, updateUser, uploadAvatar } from "../controllers/usersController.js";
import authMiddleware from "../middleware/auth.js";
import multer from "multer";

const router = Router();
const upload = multer({ dest: 'uploads/avatars/' });

/**
 * @swagger
 * /users/{id}:
 *   get:
 *     summary: Get user by ID
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User profile
 */
router.get("/:id", authMiddleware, getUserById);

/**
 * @swagger
 * /users/{id}:
 *   put:
 *     summary: Update user profile
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *               avatar_url:
 *                 type: string
 *     responses:
 *       200:
 *         description: Profile updated
 */
router.put("/:id", authMiddleware, updateUser);

/**
 * @swagger
 * /users/{id}/avatar:
 *   post:
 *     summary: Upload user avatar
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               avatar:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Avatar uploaded successfully
 */
router.post("/:id/avatar", authMiddleware, upload.single('avatar'), uploadAvatar);

router.get("/", getUsers);
router.post("/", createUser);

export default router;
```

## 3. Update Users Controller (src/controllers/usersController.js)

Add these functions to your existing controller:

```javascript
import path from "path";
import fs from "fs";

// Get user by ID
export async function getUserById(req, res) {
  try {
    const { id } = req.params;
    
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

    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

// Update user profile
export async function updateUser(req, res) {
  try {
    const { id } = req.params;
    const { name, email, avatar_url } = req.body;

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
    if (avatar_url !== undefined) {
      updates.push("avatar_url = ?");
      values.push(avatar_url);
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

    res.json({ success: true, user: updatedUser });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

// Upload avatar
export async function uploadAvatar(req, res) {
  try {
    const { id } = req.params;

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
    const filePath = path.join('uploads/avatars', fileName);
    
    // Create directory if it doesn't exist
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.renameSync(req.file.path, filePath);

    // Update user's avatar_url
    const avatarUrl = `/uploads/avatars/${fileName}`;
    await db.run(
      "UPDATE users SET avatar_url = ? WHERE id = ?",
      [avatarUrl, id]
    );

    res.json({ success: true, avatarUrl });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}
```

## 4. Install multer for file uploads

```bash
npm install multer
```

## 5. Serve static files for avatars (in src/server.js)

Add this line before your routes:

```javascript
import express from "express";
// ... other imports

const app = express();

// Serve uploaded files
app.use('/uploads', express.static('uploads'));

// ... rest of your server setup
```

## Summary

After making these changes:
1. Run the database migration
2. Install multer
3. Update the routes, controller, and server files
4. Restart your backend server

The frontend is already configured to use these endpoints!
