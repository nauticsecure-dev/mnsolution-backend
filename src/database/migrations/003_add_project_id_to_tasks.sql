-- Add project_id column to tasks table
ALTER TABLE tasks ADD COLUMN project_id TEXT;

-- No foreign key constraint since SQLite doesn't have foreign keys by default in this setup
-- and projects are in Supabase, not in the SQLite backend
