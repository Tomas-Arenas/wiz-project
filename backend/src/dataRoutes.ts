import express from 'express';
import multer from 'multer';
import Papa from 'papaparse';
import { authenticateToken } from './auth.js';
import { db } from './db.js';

const router = express.Router();

// Configure multer for file uploads
const upload = multer({ storage: multer.memoryStorage() });

// Upload CSV and store as dataset
router.post('/upload', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const accountId = req.body.accountId;
    if (!accountId) {
      return res.status(400).json({ error: 'Account ID required' });
    }

    // Check if user has access to account
    const userId = (req as any).user.id;
    const accountCheck = await db.get(
      'SELECT 1 FROM user_accounts WHERE user_id = ? AND account_id = ?',
      [userId, accountId]
    );
    if (!accountCheck) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Parse CSV
    const csvText = req.file.buffer.toString('utf-8');
    const parsed = Papa.parse(csvText, {
      header: true,
      skipEmptyLines: true,
    });

    if (parsed.errors.length > 0) {
      return res.status(400).json({ error: 'Invalid CSV format', details: parsed.errors });
    }

    // Store in DB
    const dataJson = JSON.stringify(parsed.data);
    const name = req.body.name || req.file.originalname.replace('.csv', '');

    const result = await db.run(
      'INSERT INTO datasets (account_id, name, data) VALUES (?, ?, ?)',
      [accountId, name, dataJson]
    );

    res.json({ id: result.lastID, name, message: 'Dataset uploaded successfully' });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get datasets for account
router.get('/', authenticateToken, async (req, res) => {
  try {
    const accountId = req.query.accountId as string;
    if (!accountId) {
      return res.status(400).json({ error: 'Account ID required' });
    }

    // Check access
    const userId = (req as any).user.id;
    const accountCheck = await db.get(
      'SELECT 1 FROM user_accounts WHERE user_id = ? AND account_id = ?',
      [userId, accountId]
    );
    if (!accountCheck) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const datasets = await db.all(
      'SELECT id, name, created_at FROM datasets WHERE account_id = ? ORDER BY created_at DESC',
      [accountId]
    );

    res.json(datasets);
  } catch (error) {
    console.error('Get datasets error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get specific dataset data
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const datasetId = req.params.id;

    // Get dataset and check access
    const dataset = await db.get(
      'SELECT d.*, ua.account_id FROM datasets d JOIN user_accounts ua ON d.account_id = ua.account_id WHERE d.id = ? AND ua.user_id = ?',
      [datasetId, (req as any).user.id]
    );

    if (!dataset) {
      return res.status(404).json({ error: 'Dataset not found or access denied' });
    }

    const data = JSON.parse(dataset.data);
    res.json({ id: dataset.id, name: dataset.name, data });
  } catch (error) {
    console.error('Get dataset error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;