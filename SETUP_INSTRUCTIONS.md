# Backend Setup Instructions

## Required Steps to Enable Profile Features

### 1. Install multer for file uploads
```bash
cd mnsolutions-backend-main
npm install multer
```

### 2. Add avatar_url to existing database
If your database already exists, run this SQL:
```sql
ALTER TABLE users ADD COLUMN avatar_url TEXT;
```

Or if starting fresh, just run the migration:
```bash
npm run migrate
```

### 3. Restart your backend server
```bash
npm start
```

### 4. Test the endpoints
The following endpoints are now available:
- `GET /users/:id` - Get user profile (requires auth)
- `PUT /users/:id` - Update user profile (requires auth)
- `POST /users/:id/avatar` - Upload avatar (requires auth, multipart/form-data)

All user profile endpoints require authentication via Bearer token in the Authorization header.

### Notes
- Avatar files are stored in `uploads/avatars/` directory
- The directory is automatically created if it doesn't exist
- Static files are served from `/uploads` path
