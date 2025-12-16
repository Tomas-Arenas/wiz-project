import express from 'express';
import { hashPassword, verifyPassword, generateToken, authenticate } from './auth.js'
import db, { run, get, all, statements } from './db.js'

type AuthRequest = express.Request & {
  user?: {
    id: number;
    account_id?: number;
    username: string;
    role: string;
  };
};

const router = express.Router();

// Register new account and admin user
router.post('/register', async (req, res) => {
  const { accountName, username, password } = req.body;

  if (!accountName || !username || !password) {
    return res.status(400).json({ error: 'Account name, username, and password required' });
  }

  try {
    // Create account
    const accountResult = await run(statements.createAccount, [accountName]);
    const accountId = accountResult.lastID;

    // Create admin user
    const passwordHash = await hashPassword(password);
    const userResult = await run(statements.createUser, [username, passwordHash, 'admin']);
    const userId = userResult.lastID;

    // Add user to account as admin
    await run(statements.addUserToAccount, [userId, accountId, 'admin']);

    // Set admin for account
    await run(statements.updateAccountAdmin, [userId, accountId]);

    const token = generateToken({ id: userId, account_id: accountId, username, role: 'admin' });
    res.json({
      token,
      user: { id: userId, username, role: 'admin' },
      account: { id: accountId, name: accountName, role: 'admin' }
    });
  } catch (error: any) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res.status(409).json({ error: 'Username already exists' });
    } else {
      res.status(500).json({ error: 'Registration failed' });
    }
  }
});

// Login
router.post('/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  try {
    const user = await get(statements.getUserByUsername, [username]);
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken({
      id: user.id,
      username: user.username,
      role: user.role
    });

    res.json({ token, user: { id: user.id, username: user.username, role: user.role } });
  } catch (error) {
    res.status(500).json({ error: 'Login failed' });
  }
});

// Get user accounts
router.get('/user/accounts', authenticate, async (req: AuthRequest, res) => {
  try {
    const accounts = await all(statements.getUserAccounts, [req.user!.id]);
    res.json(accounts);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch user accounts' });
  }
});

// Select account (returns new token with account_id)
router.post('/select-account', authenticate, async (req: AuthRequest, res) => {
  const { accountId } = req.body;

  if (!accountId) {
    return res.status(400).json({ error: 'Account ID required' });
  }

  try {
    // Verify user has access to this account
    const userAccounts = await all(statements.getUserAccounts, [req.user!.id]);
    const account = userAccounts.find((acc: any) => acc.id === accountId);

    if (!account) {
      return res.status(403).json({ error: 'Access denied to this account' });
    }

    // Generate new token with account_id
    const token = generateToken({
      id: req.user!.id,
      account_id: accountId,
      username: req.user!.username,
      role: account.role // Use the role from user_accounts
    });

    res.json({ token, account: { id: account.id, name: account.name, role: account.role } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to select account' });
  }
});

// Get users for current account
router.get('/users', authenticate, async (req: AuthRequest, res) => {
  const accountId = req.user!.account_id;

  if (!accountId) {
    return res.status(400).json({ error: 'Account not selected' });
  }

  try {
    const users = await all(statements.getAccountUsers, [accountId]);
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Add user to account (admin only)
router.post('/users', authenticate, async (req: AuthRequest, res) => {
  const { username, password, role = 'user' } = req.body;
  const accountId = req.user!.account_id;

  if (!accountId) {
    return res.status(400).json({ error: 'Account not selected' });
  }

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  if (role !== 'user' && role !== 'admin') {
    return res.status(400).json({ error: 'Invalid role' });
  }

  try {
    // Check if user exists
    let user = await get(statements.getUserByUsername, [username]);

    if (!user) {
      // Create new user
      const passwordHash = await hashPassword(password);
      const result = await run(statements.createUser, [username, passwordHash, role]);
      user = { id: result.lastID };
    }

    // Add user to account
    await run(statements.addUserToAccount, [user.id, accountId, role]);

    res.json({ id: user.id, username, role });
  } catch (error: any) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res.status(409).json({ error: 'User already in this account' });
    } else {
      res.status(500).json({ error: 'Failed to add user to account' });
    }
  }
});

// Get all accounts (for account selection)
router.get('/accounts', async (req, res) => {
  try {
    const accounts = await all(statements.getAllAccounts, []);
    res.json(accounts);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch accounts' });
  }
});

export default router;