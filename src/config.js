// src/config.js
import dotenv from "dotenv";
dotenv.config();

// Validate required environment variables
if (!process.env.JWT_SECRET) {
  console.error('FATAL ERROR: JWT_SECRET environment variable is not set!');
  console.error('Please set JWT_SECRET to a cryptographically secure random string.');
  process.exit(1);
}

export default {
  PORT: process.env.PORT || 5004,
  JWT_SECRET: process.env.JWT_SECRET,
  MAIL_CONFIG_ENCRYPTION_KEY:
    process.env.MAIL_CONFIG_ENCRYPTION_KEY || process.env.JWT_SECRET,
  NODE_ENV: process.env.NODE_ENV || "development"
};
