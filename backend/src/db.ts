import sqlite3 from 'sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = path.join(process.cwd(), 'database.db');

// Ensure database directory exists
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new sqlite3.Database(DB_PATH);

// Enable foreign keys
db.run('PRAGMA foreign_keys = ON');

// Initialize schema
const schemaPath = path.join(process.cwd(), 'src', 'schema.sql');
const schema = fs.readFileSync(schemaPath, 'utf8');
db.exec(schema);

// Promisify common operations
export const run = (sql: string, params: any[] = []): Promise<any> => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
};

export const get = (sql: string, params: any[] = []): Promise<any> => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

export const all = (sql: string, params: any[] = []): Promise<any[]> => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

export default db;

// Prepared statements for common operations
export const statements = {
  // Accounts
  createAccount: 'INSERT INTO accounts (name) VALUES (?)',
  getAccountById: 'SELECT * FROM accounts WHERE id = ?',
  getAllAccounts: 'SELECT id, name FROM accounts',
  updateAccountAdmin: 'UPDATE accounts SET admin_user_id = ? WHERE id = ?',

  // Users
  createUser: 'INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)',
  getUserByUsername: 'SELECT * FROM users WHERE username = ?',
  getUserById: 'SELECT * FROM users WHERE id = ?',
  getUsersByAccount: 'SELECT u.id, u.username, ua.role, u.created_at FROM users u JOIN user_accounts ua ON u.id = ua.user_id WHERE ua.account_id = ?',

  // User Accounts
  addUserToAccount: 'INSERT INTO user_accounts (user_id, account_id, role) VALUES (?, ?, ?)',
  getUserAccounts: 'SELECT a.id, a.name, ua.role FROM accounts a JOIN user_accounts ua ON a.id = ua.account_id WHERE ua.user_id = ?',
  getAccountUsers: 'SELECT u.id, u.username, ua.role FROM users u JOIN user_accounts ua ON u.id = ua.user_id WHERE ua.account_id = ?',

  // Appliances
  createAppliance: 'INSERT INTO appliances (account_id, room_id, name, type, ip_address, port, x, y, brightness, config) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  getApplianceById: 'SELECT * FROM appliances WHERE id = ? AND account_id = ?',
  getAppliancesByAccount: 'SELECT a.*, u.username as current_user_name FROM appliances a LEFT JOIN users u ON a.current_user_id = u.id WHERE a.account_id = ?',
  updateApplianceState: 'UPDATE appliances SET current_user_id = ?, brightness = ?, last_updated = CURRENT_TIMESTAMP WHERE id = ? AND account_id = ?',
  deleteAppliance: 'DELETE FROM appliances WHERE id = ? AND account_id = ?',

  // Rooms
  createRoom: 'INSERT INTO rooms (account_id, name, x, y, width, height, shape) VALUES (?, ?, ?, ?, ?, ?, ?)',
  getRoomsByAccount: 'SELECT * FROM rooms WHERE account_id = ?',
  updateRoom: 'UPDATE rooms SET name = ?, x = ?, y = ?, width = ?, height = ?, shape = ? WHERE id = ? AND account_id = ?',
  deleteRoom: 'DELETE FROM rooms WHERE id = ? AND account_id = ?',

  // Usage logs
  logUsage: 'INSERT INTO usage_logs (user_id, appliance_id, action) VALUES (?, ?, ?)',
  getUsageByUser: 'SELECT ul.*, a.name as appliance_name FROM usage_logs ul JOIN appliances a ON ul.appliance_id = a.id WHERE ul.user_id = ? ORDER BY ul.timestamp DESC',
  getUsageByAccount: 'SELECT ul.*, a.name as appliance_name, u.username FROM usage_logs ul JOIN appliances a ON ul.appliance_id = a.id JOIN users u ON ul.user_id = u.id WHERE a.account_id = ? ORDER BY ul.timestamp DESC',
};