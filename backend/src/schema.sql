-- Database schema for Wiz project
-- Accounts table: represents a group/family account
CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  admin_user_id INTEGER, -- Reference to the admin user
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (admin_user_id) REFERENCES users(id)
);

-- Users table: individual users (can belong to multiple accounts)
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- User accounts junction table: many-to-many relationship
CREATE TABLE IF NOT EXISTS user_accounts (
  user_id INTEGER NOT NULL,
  account_id INTEGER NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, account_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);

-- Appliances table: list of appliances per account
CREATE TABLE IF NOT EXISTS appliances (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id INTEGER NOT NULL,
  room_id INTEGER, -- room where appliance is located
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'light', -- for future expansion
  ip_address TEXT NOT NULL,
  port INTEGER NOT NULL,
  x REAL, -- x position within room
  y REAL, -- y position within room
  brightness INTEGER DEFAULT 100, -- brightness level 0-100 for dimmable devices
  config TEXT, -- JSON string for device-specific config (BLID, password, etc.)
  current_user_id INTEGER, -- who has it on currently, NULL if off
  last_updated DATETIME,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE SET NULL,
  FOREIGN KEY (current_user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- Rooms: define rooms in the house layout
CREATE TABLE IF NOT EXISTS rooms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  x REAL NOT NULL, -- top-left x
  y REAL NOT NULL, -- top-left y
  width REAL NOT NULL,
  height REAL NOT NULL,
  shape TEXT, -- JSON for complex shapes, NULL for rectangle
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);

-- Usage logs: track when appliances are used by users
CREATE TABLE IF NOT EXISTS usage_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  appliance_id INTEGER NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('on', 'off', 'start', 'stop', 'dock')),
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (appliance_id) REFERENCES appliances(id) ON DELETE CASCADE
);

-- Datasets: store uploaded CSV data for plotting
CREATE TABLE IF NOT EXISTS datasets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  data TEXT NOT NULL, -- JSON array of objects
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);