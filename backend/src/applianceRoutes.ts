import express from 'express';
import dgram from 'dgram';
import dorita980 from 'dorita980';
import { authenticate, requireAdmin } from './auth.js'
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

function sendWizCommand(ip: string, port: number, command: object) {
  return new Promise<void>((resolve, reject) => {
    const message = Buffer.from(JSON.stringify(command));
    const socket = dgram.createSocket('udp4');

    socket.send(message, 0, message.length, port, ip, (err) => {
      socket.close();
      if (err) {
        console.error('UDP error:', err);
        reject(err);
      } else {
        resolve();
      }
    });
  });
}

async function controlRoomba(appliance: any) {
  return new Promise<void>((resolve, reject) => {
    try {
      // Extract config from appliance
      let config: { blid?: string; password?: string } = {};
      if (appliance.config) {
        try {
          config = JSON.parse(appliance.config);
        } catch (e) {
          console.warn('Failed to parse appliance config:', e);
        }
      }

      const robotBlid = config.blid || 'Roomba';
      const robotPassword = config.password || 'Roomba';

      const roomba = new dorita980.Local(robotBlid, robotPassword, appliance.ip_address, appliance.port || 8883);

      roomba.on('connect', () => {
        console.log('Connected to Roomba at', appliance.ip_address + ':' + appliance.port);
        resolve();
      });

      roomba.on('error', (err: any) => {
        console.error('Roomba connection error:', err);
        reject(err);
      });
    } catch (err) {
      reject(err);
    }
  });
}

async function controlAppliance(appliance: any, action: string, brightness?: number) {
  switch (appliance.type) {
    case 'light':
      if (action === 'on') {
        await sendWizCommand(appliance.ip_address, appliance.port, { method: 'setState', params: { state: true } });
      } else if (action === 'off') {
        await sendWizCommand(appliance.ip_address, appliance.port, { method: 'setState', params: { state: false } });
      }
      break;
    case 'fiet':
      const dimmingValue = brightness !== undefined ? brightness : (appliance.brightness !== undefined ? parseInt(appliance.brightness) : 100);
      if (action === 'on') {
        await sendWizCommand(appliance.ip_address, appliance.port, {
          method: 'setState',
          params: {
            state: true,
            dimming: dimmingValue
          }
        });
      } else if (action === 'off') {
        await sendWizCommand(appliance.ip_address, appliance.port, { method: 'setState', params: { state: false } });
      } else if (action === 'dim') {
        await sendWizCommand(appliance.ip_address, appliance.port, {
          method: 'setState',
          params: {
            state: true,
            dimming: brightness || 100
          }
        });
      }
      break;
    case 'roomba':
      // Execute the specific action
      const roombaConfig: { blid?: string; password?: string } = appliance.config ? JSON.parse(appliance.config) : {};
      const roomba = new dorita980.Local(
        roombaConfig.blid || 'Roomba',
        roombaConfig.password || 'Roomba',
        appliance.ip_address,
        appliance.port || 8883
      );

      switch (action) {
        case 'start':
          await roomba.start();
          break;
        case 'stop':
          await roomba.stop();
          break;
        case 'dock':
          await roomba.dock();
          break;
      }
      roomba.end();
      break;
    default:
      throw new Error(`Unknown appliance type: ${appliance.type}`);
  }
}

// Get appliances for account
router.get('/', authenticate, async (req: AuthRequest, res) => {
  const accountId = req.user!.account_id;

  if (!accountId) {
    return res.status(400).json({ error: 'Account not selected' });
  }

  try {
    const appliances = await all(statements.getAppliancesByAccount, [accountId]);
    res.json(appliances);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch appliances' });
  }
});

// Add appliance (any user in account)
router.post('/', authenticate, async (req: AuthRequest, res) => {
  const { name, type = 'light', ip_address, port, room_id, x, y, brightness = 100, config } = req.body;
  const accountId = req.user!.account_id;

  if (!accountId) {
    return res.status(400).json({ error: 'Account not selected' });
  }

  if (!name || !ip_address || (port === undefined || port === null)) {
    return res.status(400).json({ error: 'Name, IP address, and port required' });
  }

  try {
    const configJson = config ? JSON.stringify(config) : null;
    const result = await run(statements.createAppliance, [accountId, room_id, name, type, ip_address, port, x || 0, y || 0, brightness, configJson]);
    res.json({ id: result.lastID, name, type, ip_address, port, room_id, x, y, brightness, config });
  } catch (error) {
    res.status(500).json({ error: 'Failed to add appliance' });
  }
});

// Update appliance (users can update their own, admins can update any)
router.put('/:id', authenticate, async (req: AuthRequest, res) => {
  const { id } = req.params;
  const { name, type, ip_address, port, room_id, x, y, brightness, config } = req.body;
  const userId = req.user!.id;
  const accountId = req.user!.account_id;
  const isAdmin = req.user!.role === 'admin';

  if (!accountId) {
    return res.status(400).json({ error: 'Account not selected' });
  }

  if (!name || !ip_address || (port === undefined || port === null)) {
    return res.status(400).json({ error: 'Name, IP address, and port required' });
  }

  try {
    // Check if user owns this appliance or is admin
    const appliance = await get(statements.getApplianceById, [id, accountId]);
    if (!appliance) {
      return res.status(404).json({ error: 'Appliance not found' });
    }

    // Regular users can only update basic fields, admins can update everything
    const updateFields = isAdmin
      ? [name, type, ip_address, port, room_id, x, y, brightness, config ? JSON.stringify(config) : null, id, accountId]
      : [name, ip_address, port, room_id, x, y, brightness, config ? JSON.stringify(config) : null, id, accountId];

    const updateQuery = isAdmin
      ? 'UPDATE appliances SET name = ?, type = ?, ip_address = ?, port = ?, room_id = ?, x = ?, y = ?, brightness = ?, config = ? WHERE id = ? AND account_id = ?'
      : 'UPDATE appliances SET name = ?, ip_address = ?, port = ?, room_id = ?, x = ?, y = ?, brightness = ?, config = ? WHERE id = ? AND account_id = ?';

    await run(updateQuery, updateFields);
    res.json({ id, name, type: isAdmin ? type : appliance.type, ip_address, port, room_id, x, y, brightness, config });
  } catch (error) {
    console.error('Error updating appliance:', error);
    res.status(500).json({ error: 'Failed to update appliance' });
  }
});

// Update appliance position
router.patch('/:id/position', authenticate, async (req: AuthRequest, res) => {
  const { id } = req.params;
  const { x, y } = req.body;
  const accountId = req.user!.account_id;

  if (!accountId) {
    return res.status(400).json({ error: 'Account not selected' });
  }

  if (x === undefined || y === undefined) {
    return res.status(400).json({ error: 'x and y coordinates required' });
  }

  try {
    await run('UPDATE appliances SET x = ?, y = ? WHERE id = ? AND account_id = ?', [x, y, id, accountId]);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update position' });
  }
});

// Delete appliance (admin only)
router.delete('/:id', authenticate, requireAdmin, async (req: AuthRequest, res) => {
  const { id } = req.params;
  const accountId = req.user!.account_id;

  try {
    await run(statements.deleteAppliance, [id, accountId]);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete appliance' });
  }
});

// Turn on appliance
router.post('/:id/on', authenticate, async (req: AuthRequest, res) => {
  const { id } = req.params;
  const body = req.body || {};
  const { brightness } = body;
  const userId = req.user!.id;
  const accountId = req.user!.account_id;

  try {
    const appliance = await get(statements.getApplianceById, [id, accountId]);
    if (!appliance) {
      return res.status(404).json({ error: 'Appliance not found' });
    }

    const brightnessValue = brightness !== undefined ? parseInt(brightness) : (appliance.brightness !== undefined ? parseInt(appliance.brightness) : 100);
    await controlAppliance(appliance, 'on', brightnessValue);
    await run(statements.updateApplianceState, [userId, brightnessValue, id, accountId]);
    await run(statements.logUsage, [userId, id, 'on']);
    res.json({ ok: true });
  } catch (error) {
    console.error('Error turning on appliance:', error);
    res.status(500).json({ error: 'Failed to turn on appliance' });
  }
});

// Turn off appliance
router.post('/:id/off', authenticate, async (req: AuthRequest, res) => {
  const { id } = req.params;
  const userId = req.user!.id;
  const accountId = req.user!.account_id;

  try {
    const appliance = await get(statements.getApplianceById, [id, accountId]);
    if (!appliance) {
      return res.status(404).json({ error: 'Appliance not found' });
    }

    await controlAppliance(appliance, 'off');
    const brightnessValue = appliance.brightness !== undefined ? parseInt(appliance.brightness) : 100;
    await run(statements.updateApplianceState, [null, brightnessValue, id, accountId]);
    await run(statements.logUsage, [userId, id, 'off']);
    res.json({ ok: true });
  } catch (error) {
    console.error('Error turning off appliance:', error);
    res.status(500).json({ error: 'Failed to turn off appliance' });
  }
});

// Set brightness (for dimmable devices)
router.post('/:id/brightness', authenticate, async (req: AuthRequest, res) => {
  const { id } = req.params;
  const { brightness } = req.body;
  const userId = req.user!.id;
  const accountId = req.user!.account_id;

  if (brightness === undefined || brightness < 0 || brightness > 100) {
    return res.status(400).json({ error: 'Brightness must be between 0 and 100' });
  }

  try {
    const appliance = await get(statements.getApplianceById, [id, accountId]);
    if (!appliance) {
      return res.status(404).json({ error: 'Appliance not found' });
    }

    const brightnessValue = parseInt(brightness);
    await controlAppliance(appliance, 'dim', brightnessValue);
    await run(statements.updateApplianceState, [appliance.current_user_id, brightnessValue, id, accountId]);
    await run(statements.logUsage, [userId, id, `dim:${brightnessValue}`]);
    res.json({ ok: true });
  } catch (error) {
    console.error('Error setting brightness:', error);
    res.status(500).json({ error: 'Failed to set brightness' });
  }
});

// Roomba control endpoints
router.post('/:id/start', authenticate, async (req: AuthRequest, res) => {
  const { id } = req.params;
  const userId = req.user!.id;
  const accountId = req.user!.account_id;

  try {
    const appliance = await get(statements.getApplianceById, [id, accountId]);
    if (!appliance) {
      return res.status(404).json({ error: 'Appliance not found' });
    }

    if (appliance.type !== 'roomba') {
      return res.status(400).json({ error: 'Appliance is not a Roomba' });
    }

    await controlAppliance(appliance, 'start');
    await run(statements.updateApplianceState, [userId, id, accountId]);
    await run(statements.logUsage, [userId, id, 'start']);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to start Roomba' });
  }
});

router.post('/:id/stop', authenticate, async (req: AuthRequest, res) => {
  const { id } = req.params;
  const userId = req.user!.id;
  const accountId = req.user!.account_id;

  try {
    const appliance = await get(statements.getApplianceById, [id, accountId]);
    if (!appliance) {
      return res.status(404).json({ error: 'Appliance not found' });
    }

    if (appliance.type !== 'roomba') {
      return res.status(400).json({ error: 'Appliance is not a Roomba' });
    }

    await controlAppliance(appliance, 'stop');
    await run(statements.updateApplianceState, [null, id, accountId]);
    await run(statements.logUsage, [userId, id, 'stop']);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to stop Roomba' });
  }
});

router.post('/:id/dock', authenticate, async (req: AuthRequest, res) => {
  const { id } = req.params;
  const userId = req.user!.id;
  const accountId = req.user!.account_id;

  try {
    const appliance = await get(statements.getApplianceById, [id, accountId]);
    if (!appliance) {
      return res.status(404).json({ error: 'Appliance not found' });
    }

    if (appliance.type !== 'roomba') {
      return res.status(400).json({ error: 'Appliance is not a Roomba' });
    }

    await controlAppliance(appliance, 'dock');
    await run(statements.updateApplianceState, [null, id, accountId]);
    await run(statements.logUsage, [userId, id, 'dock']);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to dock Roomba' });
  }
});

// Get usage for current user
router.get('/usage', authenticate, async (req: AuthRequest, res) => {
  try {
    const usage = await all(statements.getUsageByUser, [req.user!.id]);
    res.json(usage);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch usage' });
  }
});

// Get usage for entire account (admin only)
router.get('/usage/account', authenticate, requireAdmin, async (req: AuthRequest, res) => {
  const accountId = req.user!.account_id;

  if (!accountId) {
    return res.status(400).json({ error: 'Account not selected' });
  }

  try {
    const usage = await all(statements.getUsageByAccount, [accountId]);
    res.json(usage);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch usage' });
  }
});

// Room management routes

// Get rooms for account
router.get('/rooms', authenticate, async (req: AuthRequest, res) => {
  const accountId = req.user!.account_id;

  if (!accountId) {
    return res.status(400).json({ error: 'Account not selected' });
  }

  try {
    const rooms = await all(statements.getRoomsByAccount, [accountId]);
    res.json(rooms);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch rooms' });
  }
});

// Add room
router.post('/rooms', authenticate, requireAdmin, async (req: AuthRequest, res) => {
  const { name, x, y, width, height, shape } = req.body;
  const accountId = req.user!.account_id;

  if (!accountId) {
    return res.status(400).json({ error: 'Account not selected' });
  }

  if (!name) {
    return res.status(400).json({ error: 'Room name required' });
  }

  try {
    const shapeJson = shape ? JSON.stringify(shape) : null;
    const result = await run(statements.createRoom, [accountId, name, x || 0, y || 0, width || 100, height || 100, shapeJson]);
    res.json({ id: result.lastID, name, x, y, width, height, shape });
  } catch (error) {
    res.status(500).json({ error: 'Failed to add room' });
  }
});

// Update room
router.put('/rooms/:id', authenticate, requireAdmin, async (req: AuthRequest, res) => {
  const { id } = req.params;
  const { name, x, y, width, height, shape } = req.body;
  const accountId = req.user!.account_id;

  if (!name || x === undefined || y === undefined || width === undefined || height === undefined) {
    return res.status(400).json({ error: 'Name, position, and dimensions required' });
  }

  try {
    const shapeJson = shape ? JSON.stringify(shape) : null;
    await run(statements.updateRoom, [name, x, y, width, height, shapeJson, id, accountId]);
    res.json({ id, name, x, y, width, height, shape });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update room' });
  }
});

// Delete room
router.delete('/rooms/:id', authenticate, requireAdmin, async (req: AuthRequest, res) => {
  const { id } = req.params;
  const accountId = req.user!.account_id;

  try {
    await run(statements.deleteRoom, [id, accountId]);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete room' });
  }
});

export default router;