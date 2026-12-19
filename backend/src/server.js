import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import csv from 'csv-parser';
import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import rateLimit from 'express-rate-limit';
import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { pool } from './db.js';
import { initDb } from './initDb.js';

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(__dirname, '../uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(uploadsDir));

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET must be at least 32 characters');
  process.exit(1);
}
const loginLimiter = rateLimit({ windowMs: 5 * 60 * 1000, max: 50, skipSuccessfulRequests: true });
const resetRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many OTP requests. Try again later.' },
});
const resetUsernameLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many password reset attempts. Try again later.' },
});
const resetVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many OTP verification attempts. Try again later.' },
});
const resetCompleteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many password reset attempts. Try again later.' },
});
const upload = multer({ dest: uploadsDir, limits: { fileSize: 5 * 1024 * 1024 } });
const isActiveStatus = status => typeof status === 'string' && status.trim().toLowerCase() === 'active';
const isoDateString = value => {
  if (typeof value === 'string') return value.slice(0, 10);
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  return '';
};
const addisAbabaNow = now => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Addis_Ababa',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(now).filter(part => part.type !== 'literal').map(part => [part.type, part.value])
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`
  };
};
const effectiveStudentStatus = (student, now = new Date()) => {
  // The stored status is the configured deactivation; derive the current status
  // from the Ethiopia date/time so the same schedule applies to all gate checks.
  if (student.status !== 'inactive') return 'active';
  const fromDate = isoDateString(student.status_from_date);
  const toDate = isoDateString(student.status_to_date);
  if (!fromDate || !toDate) return 'inactive';
  const current = addisAbabaNow(now);
  if (current.date < fromDate || current.date > toDate) return 'active';
  const startTime = typeof student.status_start_time === 'string'
    ? student.status_start_time.slice(0, 5) : '';
  const endTime = typeof student.status_end_time === 'string'
    ? student.status_end_time.slice(0, 5) : '';
  if (!startTime || !endTime) return 'inactive';
  if (startTime <= endTime)
    return current.time >= startTime && current.time <= endTime ? 'inactive' : 'active';
  return current.time >= startTime || current.time <= endTime ? 'inactive' : 'active';
};
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const adminResetContactMessage = 'Please contact your System Administrator to reset your password.';
const workerRoleTeams={head_cooker:'cooker',cooker:'cooker',bread_maker:'bread_maker',azegaj:'azegaj',server:'server'};
const defaultWorkerRoleByTeam={cooker:'cooker',bread_maker:'bread_maker',azegaj:'azegaj',server:'server'};
const validWorkerRoles=['head_cooker','cooker','bread_maker','azegaj','server','cleaner','asset_guard'];
const validWorkerTeams=['cooker','bread_maker','azegaj','server'];
const validFoodUnits=['kg','liter','quintal','piece','pack','carton'];
const serverWorkstations=['gate_counter','wot_server','injera_server','serving_assistant','plate_collector','dish_washer','clean_plate_presenter'];
const normalizedItemKey=value=>String(value||'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
function getNameParts({first_name,last_name,full_name}={}) {
  const first=typeof first_name==='string'?first_name.trim():'';
  const last=typeof last_name==='string'?last_name.trim():'';
  if(first_name!==undefined||last_name!==undefined)
    return first&&last?{first_name:first,last_name:last}:null;
  const full=typeof full_name==='string'?full_name.trim():'';
  const [legacyFirst,...legacyLast]=full.split(/\s+/);
  return legacyFirst&&legacyLast.length
    ?{first_name:legacyFirst,last_name:legacyLast.join(' ')}
    :null;
}
const fullNameFromParts=({first_name,last_name})=>`${first_name} ${last_name}`.trim();
const conversionDefaults={
  teff:{item_label:'Teff',output_unit:'injera_pieces',conversion_factor:300},
  rice:{item_label:'Rice',output_unit:'servings',conversion_factor:12},
  bread:{item_label:'Bread',output_unit:'pieces',conversion_factor:1},
  general:{item_label:'General Food',output_unit:'portions',conversion_factor:1}
};
async function getConversion(client,itemName){
  const key=normalizedItemKey(itemName);
  const exact=key==='teff'||key.includes('teff')?'teff':key.includes('rice')?'rice':key.includes('bread')?'bread':'general';
  const result=await client.query('SELECT * FROM food_conversion_settings WHERE item_key=$1',[exact]);
  const setting=result.rows[0]||conversionDefaults[exact];
  return {...setting,item_key:exact};
}
function calculateFoodOutput(inputQuantity,inputUnit,conversionFactor,studentCount=0){
  const quantity=Number(inputQuantity);
  const kg=inputUnit==='quintal'?quantity*100:inputUnit==='kg'?quantity:quantity;
  const output=kg*Number(conversionFactor);
  const students=Math.max(0,Number(studentCount)||0);
  return {outputQuantity:Math.round(output*100)/100,perStudent:students?Math.round(output*10000/students)/10000:0};
}
const normalizeTeam = value => typeof value==='string'
  ? value.trim().toLowerCase().replace(/[\s_-]+/g,'')
  : '';
const canonicalTeam = value=>{
  const normalized=normalizeTeam(value);
  return ['azegaj','cooker','breadmaker','server'].includes(normalized)
    ? normalized==='breadmaker'?'bread_maker':normalized
    : null;
};

function auth(requiredRoles) {
  return async (req, res, next) => {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'Authentication required', code: 'AUTHENTICATION_REQUIRED' });

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({ error: 'Session is invalid or expired. Please sign in again.', code: 'SESSION_INVALID' });
    }

    const sessionId = typeof decoded.session_id === 'string' ? decoded.session_id : '';
    const userId = decoded.id ?? decoded.userId;
    const numericUserId = Number(userId);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId)
      || !Number.isSafeInteger(numericUserId) || numericUserId <= 0) {
      return res.status(401).json({ error: 'Session is invalid or expired. Please sign in again.', code: 'SESSION_INVALID' });
    }

    let user;
    try {
      const { rows } = await pool.query(
        'SELECT id, username, first_name, last_name, full_name, role, team_group, student_id, status, must_change_password, avatar_url, theme_preference FROM users WHERE id = $1',
        [numericUserId]
      );
      user = rows[0];
      if (!user || !isActiveStatus(user.status)) {
        return res.status(401).json({ error: 'Account inactive or unavailable', code: 'SESSION_REVOKED' });
      }
      if ((decoded.username && user.username !== decoded.username)
        || (decoded.role && user.role !== decoded.role)) {
        return res.status(401).json({ error: 'Session is invalid or expired. Please sign in again.', code: 'SESSION_INVALID' });
      }

      const { rows: activeSessions } = await pool.query(
        `UPDATE user_sessions SET last_active_at=CURRENT_TIMESTAMP
         WHERE session_id=$1::uuid AND user_id=$2 AND is_revoked=false
         RETURNING session_id`,
        [sessionId, numericUserId]
      );
      if (!activeSessions.length) {
        return res.status(401).json({
          error: 'You were logged out because your account signed in on another device/session.',
          code: 'SESSION_REPLACED',
        });
      }
    } catch (error) {
      console.error('Authentication session check failed:', error);
      return res.status(503).json({ error: 'Unable to verify your session. Please try again.' });
    }

    if (requiredRoles && !requiredRoles.includes(user.role)) return res.status(403).json({ error: 'Insufficient permissions' });
    req.user = user;
    req.sessionId = sessionId;
    next();
  };
}
function sign(user, sessionId) {
  return jwt.sign({ id: user.id, username: user.username, role: user.role, session_id:sessionId }, process.env.JWT_SECRET, { expiresIn: '8h' });
}
function deviceLabel(userAgent='') {
  const browser=userAgent.includes('Edg/')?'Edge':userAgent.includes('Chrome/')?'Chrome':userAgent.includes('Firefox/')?'Firefox':userAgent.includes('Safari/')?'Safari':'Browser';
  const os=userAgent.includes('Windows')?'Windows':userAgent.includes('Android')?'Android':userAgent.includes('iPhone')?'iOS':userAgent.includes('Mac OS')?'macOS':'Unknown OS';
  return `${browser} / ${os}`;
}
function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}
function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM?.trim() || user;

  if (!user || !pass) return null;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('SMTP_PORT must be a valid port number.');
  }

  return {
    host,
    port,
    secure: false,
    from,
    auth: { user, pass },
  };
}
async function sendAdminOtpEmail(email, otp, smtp) {
  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: smtp.auth,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  await transporter.sendMail({
    from: smtp.from,
    to: email,
    subject: 'SCMS administrator password reset code',
    text: `Your SCMS administrator password reset code is ${otp}. It expires in 10 minutes.`,
  });
}
async function ensureActiveAdminRemains(req, res, id, nextRole, nextStatus) {
  const { rows } = await pool.query(
    'SELECT role,status FROM users WHERE id=$1::int',
    [id]
  );
  const target = rows[0];
  if (!target) {
    res.status(404).json({ error: 'User not found' });
    return false;
  }

  const removingAdmin = target.role === 'admin'
    && target.status === 'active'
    && (nextStatus === 'inactive' || (nextRole !== undefined && nextRole !== 'admin'));
  if (!removingAdmin) return true;

  if (String(id) === String(req.user.id)) {
    res.status(409).json({ error: 'You cannot deactivate or change the role of your own administrator account' });
    return false;
  }

  const { rows: activeAdmins } = await pool.query(
    "SELECT COUNT(*)::int AS count FROM users WHERE role='admin' AND status='active'"
  );
  if (activeAdmins[0].count <= 1) {
    res.status(409).json({ error: 'Cannot deactivate or change the role of the last active administrator' });
    return false;
  }
  return true;
}
async function preventAdminSelfDeactivation(req, res, id, status) {
  if (status !== 'inactive') return true;
  const { rows } = await pool.query(
    'SELECT id,username FROM users WHERE id=$1::int',
    [id]
  );
  const target = rows[0];
  if (!target) {
    res.status(404).json({ error: 'User not found' });
    return false;
  }
  if (String(target.id) === String(req.user.id) || target.username.toLowerCase() === 'admin') {
    res.status(400).json({ error: 'You cannot deactivate the main admin account or your own active session.' });
    return false;
  }
  return true;
}
async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch (rollbackError) { console.error('Transaction rollback failed:', rollbackError); }
    throw error;
  } finally {
    client.release();
  }
}

app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok', database: 'online' }); }
  catch (e) { res.status(503).json({ status: 'error', database: 'offline', error: e.message }); }
});

app.post('/api/auth/login', loginLimiter, async (req, res) => {
  const { username, password } = req.body;
  const normalizedUsername = typeof username === 'string' ? username.trim() : '';
  if (!normalizedUsername || typeof password !== 'string')
    return res.status(401).json({ error: 'Invalid username or password' });
  const { rows } = await pool.query(
    `SELECT * FROM users
     WHERE LOWER(username) = LOWER($1)
     ORDER BY CASE WHEN username = $1 THEN 0 ELSE 1 END, id
     LIMIT 1`,
    [normalizedUsername]
  );
  const user = rows[0];
  if (!user)
    return res.status(401).json({ error: 'Invalid username or password' });
  if (!isActiveStatus(user.status))
    return res.status(403).json({ error: 'Account inactive or unavailable' });
  const validHash = typeof user.password_hash === 'string'
    && /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(user.password_hash);
  if (!validHash || !(await bcrypt.compare(password, user.password_hash)))
    return res.status(401).json({ error: 'Invalid username or password' });
  const sessionId=randomUUID();
  const userAgent=req.get('user-agent')||'';
  const ipAddress=(req.headers['x-forwarded-for']||req.ip||'').toString().split(',')[0].trim();
  const sessionCreated=await withTransaction(async client=>{
    const {rows:lockedUsers}=await client.query('SELECT status FROM users WHERE id=$1 FOR UPDATE',[user.id]);
    if(!lockedUsers[0]||!isActiveStatus(lockedUsers[0].status))return false;
    await client.query('UPDATE user_sessions SET is_revoked=true WHERE user_id=$1 AND is_revoked=false',[user.id]);
    await client.query(`INSERT INTO user_sessions(session_id,user_id,device_label,user_agent,ip_address)
      VALUES($1,$2,$3,$4,$5)`,
    [sessionId,user.id,deviceLabel(userAgent),userAgent,ipAddress||null]);
    return true;
  });
  if(!sessionCreated)return res.status(403).json({error:'Account inactive or unavailable'});
  res.json({ token: sign(user,sessionId), session_id:sessionId, user: { id:user.id, username:user.username, first_name:user.first_name, last_name:user.last_name, full_name:user.full_name, email:user.role==='admin'?user.email||null:undefined, role:user.role, team_group:user.team_group, student_id:user.student_id, must_change_password:user.must_change_password, avatar_url:user.avatar_url, theme_preference:user.theme_preference||'bright' } });
});

app.post('/api/auth/admin-password-reset/check-username', resetUsernameLimiter, async (req, res) => {
  const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  if (!username || username.length > 100) return res.status(400).json({ error: 'Enter your username.' });

  const { rows } = await pool.query(
    `SELECT id FROM users
     WHERE LOWER(BTRIM(username))=$1 AND role='admin' AND LOWER(BTRIM(status))='active'
     LIMIT 1`,
    [username]
  );
  if (!rows[0]) return res.status(404).json({ error: adminResetContactMessage });
  res.json({ message: 'Administrator username verified.' });
});

app.post('/api/auth/admin-password-reset/request', resetRequestLimiter, async (req, res) => {
  const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!username || username.length > 100) return res.status(400).json({ error: 'Enter your username.' });
  if (!emailPattern.test(email)) return res.status(400).json({ error: 'Enter a valid admin email address.' });

  const { rows } = await pool.query(
    `SELECT id, email FROM users
     WHERE LOWER(BTRIM(username))=$1 AND LOWER(BTRIM(email))=$2
       AND role='admin' AND LOWER(BTRIM(status))='active'
     LIMIT 1`,
    [username, email]
  );
  const admin = rows[0];
  if (!admin) {
    return res.status(404).json({ error: 'The email address does not match the active System Administrator username.' });
  }
  const recipientEmail=admin.email.trim();

  let smtp;
  try {
    smtp = getSmtpConfig();
  } catch (error) {
    console.error('Invalid SMTP configuration:', error);
    return res.status(503).json({ error: 'Email delivery is not configured correctly. Contact the System Administrator.' });
  }
  if (!smtp) {
    console.warn('[admin password reset] SMTP_USER and/or SMTP_PASS are missing; SMTP delivery is unavailable.');
  }
  if (process.env.NODE_ENV === 'production' && !smtp) {
    return res.status(503).json({ error: 'Email delivery is not configured. Contact the System Administrator.' });
  }

  const otp = String(randomInt(100000, 1000000));
  const otpHash = await bcrypt.hash(otp, 10);
  await pool.query(
    `INSERT INTO admin_password_reset_otps(user_id,otp_hash,reset_token_hash,attempt_count,verified_at,expires_at,created_at)
     VALUES($1,$2,NULL,0,NULL,CURRENT_TIMESTAMP+INTERVAL '10 minutes',CURRENT_TIMESTAMP)
     ON CONFLICT(user_id) DO UPDATE SET
       otp_hash=EXCLUDED.otp_hash,reset_token_hash=NULL,attempt_count=0,verified_at=NULL,
       expires_at=EXCLUDED.expires_at,created_at=CURRENT_TIMESTAMP`,
    [admin.id, otpHash]
  );

  if (!smtp) {
    console.info(`[admin password reset] Development OTP for ${recipientEmail}: ${otp} (expires in 10 minutes)`);
    return res.json({ message: 'SMTP credentials are missing. The development OTP was printed in the server console.' });
  }

  try {
    await sendAdminOtpEmail(recipientEmail, otp, smtp);
  } catch (error) {
    await pool.query(
      'DELETE FROM admin_password_reset_otps WHERE user_id=$1 AND otp_hash=$2',
      [admin.id, otpHash]
    );
    console.error('Admin OTP email delivery failed:', error);
    return res.status(502).json({ error: 'Could not send the OTP email. Check SMTP settings and try again.' });
  }

  res.json({ message: 'A 6-digit OTP was sent to the active administrator email. It expires in 10 minutes.' });
});

app.post('/api/auth/admin-password-reset/verify', resetVerifyLimiter, async (req, res) => {
  const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
  if (!username || username.length > 100 || !emailPattern.test(email) || !/^\d{6}$/.test(otp)) {
    return res.status(400).json({ error: 'Enter the admin username, email and a valid 6-digit OTP.' });
  }

  const result = await withTransaction(async client => {
    const { rows } = await client.query(
      `SELECT u.id, otp_state.otp_hash, otp_state.attempt_count
       FROM users u
       JOIN admin_password_reset_otps otp_state ON otp_state.user_id=u.id
       WHERE LOWER(BTRIM(u.username))=$1 AND LOWER(BTRIM(u.email))=$2
         AND u.role='admin' AND LOWER(BTRIM(u.status))='active'
         AND otp_state.otp_hash IS NOT NULL AND otp_state.expires_at>CURRENT_TIMESTAMP
       FOR UPDATE OF otp_state`,
      [username, email]
    );
    const challenge = rows[0];
    if (!challenge) return { status: 400, error: 'The OTP is invalid or expired. Request a new code.' };
    if (challenge.attempt_count >= 5) {
      return { status: 429, error: 'Too many incorrect OTP attempts. Request a new code.' };
    }

    if (!(await bcrypt.compare(otp, challenge.otp_hash))) {
      await client.query(
        'UPDATE admin_password_reset_otps SET attempt_count=attempt_count+1 WHERE user_id=$1',
        [challenge.id]
      );
      return { status: 400, error: 'Incorrect OTP. Check the code and try again.' };
    }

    const resetToken = randomBytes(32).toString('hex');
    const resetTokenHash = createHash('sha256').update(resetToken).digest('hex');
    await client.query(
      `UPDATE admin_password_reset_otps
       SET otp_hash=NULL,reset_token_hash=$1,verified_at=CURRENT_TIMESTAMP,
           expires_at=CURRENT_TIMESTAMP+INTERVAL '10 minutes'
       WHERE user_id=$2`,
      [resetTokenHash, challenge.id]
    );
    return { resetToken };
  });

  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json({ resetToken: result.resetToken });
});

app.post('/api/auth/admin-password-reset/complete', resetCompleteLimiter, async (req, res) => {
  const resetToken = typeof req.body?.resetToken === 'string' ? req.body.resetToken : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!/^[a-f0-9]{64}$/i.test(resetToken)) return res.status(400).json({ error: 'Verify the OTP before resetting the password.' });
  if (password.length < 8 || password.length > 128) {
    return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
  }
  if (password === '12345678') return res.status(400).json({ error: 'Password cannot remain 12345678.' });

  const resetTokenHash = createHash('sha256').update(resetToken).digest('hex');
  const changed = await withTransaction(async client => {
    const { rows } = await client.query(
      `SELECT u.id
       FROM users u
       JOIN admin_password_reset_otps otp_state ON otp_state.user_id=u.id
       WHERE otp_state.reset_token_hash=$1 AND otp_state.verified_at IS NOT NULL
         AND otp_state.expires_at>CURRENT_TIMESTAMP
         AND u.role='admin' AND LOWER(BTRIM(u.status))='active'
       FOR UPDATE OF u,otp_state`,
      [resetTokenHash]
    );
    const admin = rows[0];
    if (!admin) return false;

    const passwordHash = await bcrypt.hash(password, 10);
    await client.query(
      'UPDATE users SET password_hash=$1,must_change_password=false WHERE id=$2',
      [passwordHash, admin.id]
    );
    await client.query(
      'UPDATE user_sessions SET is_revoked=true WHERE user_id=$1 AND is_revoked=false',
      [admin.id]
    );
    await client.query('DELETE FROM admin_password_reset_otps WHERE user_id=$1', [admin.id]);
    return true;
  });

  if (!changed) return res.status(400).json({ error: 'The reset session is invalid or expired. Request a new OTP.' });
  res.json({ message: 'Admin password reset successfully. You can now sign in.' });
});

app.post('/api/auth/change-password', auth(), async (req, res) => {
  const { password,current_password } = req.body;
  if (!password || password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  if (password === '12345678') return res.status(400).json({ error: 'Password cannot remain 12345678' });
  if (typeof current_password !== 'string' || !current_password)
    return res.status(400).json({ error: 'Current password is required' });
  const userResult=await pool.query('SELECT password_hash FROM users WHERE id=$1',[req.user.id]);
  const currentHash=userResult.rows[0]?.password_hash;
  const currentValid=typeof currentHash==='string'&&await bcrypt.compare(current_password,currentHash);
  const initialPasswordAllowed=req.user.must_change_password&&current_password==='12345678';
  if(!currentValid&&!initialPasswordAllowed)return res.status(401).json({ error:'Current password is incorrect' });
  const hash = await bcrypt.hash(password, 10);
  await pool.query('UPDATE users SET password_hash=$1,must_change_password=false WHERE id=$2', [hash, req.user.id]);
  res.json({ token: sign(req.user,req.sessionId), session_id:req.sessionId, message: 'Password changed successfully' });
});
app.get('/api/auth/sessions',auth(),async(req,res)=>{
  const {rows}=await pool.query(`SELECT session_id,device_label,user_agent,ip_address,created_at,last_active_at,is_revoked
    FROM user_sessions WHERE user_id=$1 AND is_revoked=false ORDER BY created_at DESC`,[req.user.id]);
  const current=rows.find(row=>row.session_id===req.sessionId);
  const newLoginAlert=Boolean(current&&rows.some(row=>row.session_id!==req.sessionId&&row.created_at>current.created_at));
  res.json({sessions:rows,current_session_id:req.sessionId,new_login_alert:newLoginAlert});
});
app.delete('/api/auth/sessions/:id',auth(),async(req,res)=>{
  if(!/^[0-9a-f-]{36}$/i.test(req.params.id))return res.status(400).json({error:'Invalid session ID'});
  const result=await pool.query(`UPDATE user_sessions SET is_revoked=true
    WHERE session_id=$1::uuid AND user_id=$2 AND is_revoked=false RETURNING session_id`,
  [req.params.id,req.user.id]);
  if(!result.rowCount)return res.status(404).json({error:'Session not found'});
  res.json({ok:true,current_session:req.params.id===req.sessionId});
});
app.delete('/api/auth/sessions',auth(),async(req,res)=>{
  const result=await pool.query(`UPDATE user_sessions SET is_revoked=true
    WHERE user_id=$1 AND is_revoked=false AND session_id<>$2::uuid`,
  [req.user.id,req.sessionId]);
  res.json({ok:true,revoked:result.rowCount});
});
app.put('/api/auth/preferences',auth(),async(req,res)=>{
  const theme=req.body?.theme;
  if(!['bright','dark'].includes(theme))return res.status(400).json({error:'Theme must be bright or dark'});
  const {rows}=await pool.query(`UPDATE users SET theme_preference=$1 WHERE id=$2
    RETURNING id,username,first_name,last_name,full_name,role,team_group,student_id,status,must_change_password,avatar_url,theme_preference`,
  [theme,req.user.id]);
  res.json({user:rows[0]});
});
app.get('/api/auth/profile', auth(), async (req,res)=>{
  const {rows}=await pool.query(`SELECT id,username,first_name,last_name,full_name,email,role,team_group,
    student_id,status,must_change_password,avatar_url FROM users WHERE id=$1`,[req.user.id]);
  const profile=rows[0];
  if(!profile)return res.status(404).json({error:'User not found'});
  if(profile.role!=='admin')delete profile.email;
  res.json({user:profile});
});

app.put('/api/auth/profile', auth(), upload.single('photo'), async (req,res)=>{
  if(req.file&&!req.file.mimetype.startsWith('image/')){
    await fs.promises.unlink(req.file.path);
    return res.status(400).json({error:'Profile photo must be an image'});
  }
  const hasEmail=req.body?.email!==undefined;
  if(hasEmail&&req.user.role!=='admin'){
    if(req.file)await fs.promises.unlink(req.file.path);
    return res.status(403).json({error:'Only System Administrators can update an email address'});
  }
  if(hasEmail&&typeof req.body.email!=='string'){
    if(req.file)await fs.promises.unlink(req.file.path);
    return res.status(400).json({error:'Email must be a string'});
  }
  const email=typeof req.body?.email==='string'&&req.body.email.trim()?req.body.email.trim().toLowerCase():null;
  if(hasEmail&&req.user.role==='admin'&&!email){
    if(req.file)await fs.promises.unlink(req.file.path);
    return res.status(400).json({error:'An email address is required for administrator accounts'});
  }
  if(email&&!emailPattern.test(email)){
    if(req.file)await fs.promises.unlink(req.file.path);
    return res.status(400).json({error:'Enter a valid email address'});
  }
  const hasName=req.body?.first_name!==undefined||req.body?.last_name!==undefined||req.body?.full_name!==undefined;
  const nameParts=hasName?getNameParts(req.body):null;
  const fullName=nameParts?fullNameFromParts(nameParts):null;
  const avatarUrl=typeof req.body?.avatar_url==='string'&&req.body.avatar_url.trim()?req.body.avatar_url.trim():null;
  if(hasName&&!nameParts)return res.status(400).json({error:'First and last name are required'});
  if(!nameParts&&!avatarUrl&&!req.file&&!hasEmail)return res.status(400).json({error:'Provide a name, email or profile photo'});
  const nextAvatar=req.file?'/uploads/'+req.file.filename:avatarUrl;
  let rows;
  try{
    ({rows}=await pool.query(`UPDATE users SET first_name=COALESCE($1,first_name),last_name=COALESCE($2,last_name),
      full_name=COALESCE($3,full_name),avatar_url=COALESCE($4,avatar_url),
      email=CASE WHEN $6::boolean THEN $7 ELSE email END
      WHERE id=$5 RETURNING id,username,first_name,last_name,full_name,email,role,team_group,student_id,status,must_change_password,avatar_url`,
    [nameParts?.first_name||null,nameParts?.last_name||null,fullName,nextAvatar,req.user.id,hasEmail,email]));
  }catch(error){
    if(req.file)await fs.promises.unlink(req.file.path);
    if(error.code==='23505'&&error.constraint==='users_email_unique')return res.status(409).json({error:'Email already exists'});
    throw error;
  }
  if(hasEmail)await pool.query('DELETE FROM admin_password_reset_otps WHERE user_id=$1',[req.user.id]);
  const updatedUser=rows[0];
  if(updatedUser.role!=='admin')delete updatedUser.email;
  res.json({user:updatedUser});
});

app.get('/api/public/overview', async (_req, res) => {
  try {
    const [students, cafe, meals, users] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS c FROM students'),
      pool.query("SELECT COUNT(*)::int AS c FROM students WHERE cafe_status='cafe'"),
      pool.query('SELECT COUNT(*)::int AS c FROM meal_logs WHERE meal_date=CURRENT_DATE'),
      pool.query("SELECT COUNT(*)::int AS c FROM users WHERE status='active'")
    ]);
    res.json({ students:students.rows[0].c, cafe:cafe.rows[0].c, mealsToday:meals.rows[0].c, activeUsers:users.rows[0].c });
  } catch (e) { res.status(503).json({ error:e.message }); }
});
app.get('/api/public/menu', async (_req, res) => {
  const { rows } = await pool.query(`SELECT id,day_of_week,meal_type,dish_name,description FROM daily_menus
    WHERE is_current=TRUE AND day_of_week=CASE EXTRACT(ISODOW FROM CURRENT_DATE)::int
      WHEN 1 THEN 'Monday' WHEN 2 THEN 'Tuesday' WHEN 3 THEN 'Wednesday'
      WHEN 4 THEN 'Thursday' WHEN 5 THEN 'Friday' WHEN 6 THEN 'Saturday' WHEN 7 THEN 'Sunday'
    END
    ORDER BY CASE meal_type WHEN 'breakfast' THEN 1 WHEN 'lunch' THEN 2 ELSE 3 END`);
  res.json(rows);
});
app.post('/api/public/contact', async (req, res) => {
  const { sender_name, student_id, campus, subject, message } = req.body;
  if (!sender_name || !message) return res.status(400).json({ error:'Name and message are required' });
  await pool.query('INSERT INTO contact_messages(sender_name,student_id,campus,subject,message) VALUES($1,$2,$3,$4,$5)',
    [sender_name, student_id || null, campus || 'Tulu Awuliya', subject || '', message]);
  res.status(201).json({ message:'Message sent successfully' });
});

// Admin users and account management
app.get(['/api/admin/users','/api/users'], auth(['admin']), async (_req,res) => {
  const {rows}=await pool.query('SELECT id,username,first_name,last_name,full_name,email,phone,avatar_url,role,team_group,student_id,status,must_change_password,created_at FROM users ORDER BY id');
  res.json(rows);
});
app.patch('/api/users/:id/status', auth(['admin']), async (req,res) => {
  const {status}=req.body;
  if(!['active','inactive'].includes(status))return res.status(400).json({error:'Status must be active or inactive'});
  if(!await preventAdminSelfDeactivation(req,res,req.params.id,status))return;
  if(!await ensureActiveAdminRemains(req,res,req.params.id,undefined,status))return;
  const {rows}=await pool.query(
    'UPDATE users SET status=$1::text WHERE id=$2::int RETURNING id,username,first_name,last_name,full_name,email,role,team_group,student_id,status,must_change_password,created_at',
    [status,req.params.id]
  );
  res.json(rows[0]);
});
app.post('/api/admin/users', auth(['admin']), upload.single('photo'), async (req,res) => {
  const {username,role}=req.body;
  const phone=typeof req.body?.phone==='string'?req.body.phone.trim():'';
  const email=typeof req.body?.email==='string'&&req.body.email.trim()?req.body.email.trim().toLowerCase():null;
  const nameParts=getNameParts(req.body);
  const discardUploadedPhoto=()=>req.file?fs.promises.unlink(req.file.path):Promise.resolve();
  if(!['admin','dean','manager','store_property'].includes(role)){
    await discardUploadedPhoto();
    return res.status(400).json({error:'Invalid role'});
  }
  if(typeof username!=='string'||!username.trim()||!nameParts||!phone){
    await discardUploadedPhoto();
    return res.status(400).json({error:'Username, first name, last name, phone number and role are required'});
  }
  if(username.trim().length>100||nameParts.first_name.length>75||nameParts.last_name.length>75||phone.length>30){
    await discardUploadedPhoto();
    return res.status(400).json({error:'Username, names, and phone number exceed the allowed length'});
  }
  if(email&&(!emailPattern.test(email)||email.length>255)){
    await discardUploadedPhoto();
    return res.status(400).json({error:'Enter a valid email address'});
  }
  if(role==='admin'&&!email){
    await discardUploadedPhoto();
    return res.status(400).json({error:'An email address is required for administrator accounts'});
  }
  if(!req.file||!req.file.mimetype.startsWith('image/')){
    await discardUploadedPhoto();
    return res.status(400).json({error:'A profile photo is required and must be an image'});
  }
  try {
    const hash=await bcrypt.hash('12345678',10);
    const fullName=fullNameFromParts(nameParts);
    const avatarUrl='/uploads/'+req.file.filename;
    const {rows}=await pool.query(`INSERT INTO users(username,first_name,last_name,full_name,email,phone,avatar_url,password_hash,role,must_change_password)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,true)
      RETURNING id,username,first_name,last_name,full_name,email,phone,avatar_url,role,status,must_change_password`,
      [username.trim(),nameParts.first_name,nameParts.last_name,fullName,email,phone,avatarUrl,hash,role]);
    res.status(201).json(rows[0]);
  } catch(e) {
    await discardUploadedPhoto();
    if(e.code==='23505')return res.status(409).json({error:e.constraint==='users_email_unique'?'Email already exists':'Username already exists'});
    throw e;
  }
});
app.patch('/api/admin/users/:id', auth(['admin']), async (req,res) => {
  const {role,team_group,status}=req.body;
  if(req.body?.email!==undefined&&req.body.email!==null&&typeof req.body.email!=='string')return res.status(400).json({error:'Email must be a string'});
  const hasEmail=req.body?.email!==undefined;
  const email=typeof req.body?.email==='string'&&req.body.email.trim()?req.body.email.trim().toLowerCase():null;
  if(hasEmail&&email&&!emailPattern.test(email))return res.status(400).json({error:'Enter a valid email address'});
  const hasName=req.body?.first_name!==undefined||req.body?.last_name!==undefined||req.body?.full_name!==undefined;
  const nameParts=hasName?getNameParts(req.body):null;
  if(hasName&&!nameParts)return res.status(400).json({error:'First and last name are required'});
  if(hasEmail||role==='admin'){
    const current=await pool.query('SELECT email,role FROM users WHERE id=$1::int',[req.params.id]);
    if(!current.rows[0])return res.status(404).json({error:'User not found'});
    const nextRole=role||current.rows[0].role;
    const nextEmail=hasEmail?email:current.rows[0].email;
    if(nextRole==='admin'&&!nextEmail)return res.status(400).json({error:'An email address is required for administrator accounts'});
  }
  if(!await preventAdminSelfDeactivation(req,res,req.params.id,status))return;
  if (!await ensureActiveAdminRemains(req,res,req.params.id,role,status)) return;
  let rows;
  try{
    ({rows}=await pool.query(`UPDATE users SET first_name=COALESCE($1,first_name),last_name=COALESCE($2,last_name),
    full_name=COALESCE($3,full_name),role=COALESCE($4,role),team_group=COALESCE($5,team_group),
    status=COALESCE($6,status),email=CASE WHEN $8::boolean THEN $7 ELSE email END WHERE id=$9
    RETURNING id,username,first_name,last_name,full_name,email,role,team_group,status,must_change_password`,
    [nameParts?.first_name||null,nameParts?.last_name||null,nameParts?fullNameFromParts(nameParts):null,role||null,team_group||null,status||null,email,hasEmail,req.params.id]));
  }catch(error){
    if(error.code==='23505'&&error.constraint==='users_email_unique')return res.status(409).json({error:'Email already exists'});
    throw error;
  }
  if(!rows[0])return res.status(404).json({error:'User not found'});
  if(hasEmail)await pool.query('DELETE FROM admin_password_reset_otps WHERE user_id=$1',[rows[0].id]);
  res.json(rows[0]);
});
app.put('/api/users/:id', auth(['admin']), async (req,res) => {
  const {role,team_group,student_id,status}=req.body;
  const hasEmail=req.body?.email!==undefined;
  if(hasEmail&&req.body.email!==null&&typeof req.body.email!=='string')return res.status(400).json({error:'Email must be a string'});
  const email=typeof req.body?.email==='string'&&req.body.email.trim()?req.body.email.trim().toLowerCase():null;
  const hasName=req.body?.first_name!==undefined||req.body?.last_name!==undefined||req.body?.full_name!==undefined;
  const nameParts=hasName?getNameParts(req.body):null;
  const roles=['admin','dean','manager','store_property','team_leader','server','checker','student'];
  const teams=['cooker','server','bread_maker','azegaj'];
  if(hasName&&!nameParts)return res.status(400).json({error:'First and last name are required'});
  if(role!==undefined&&!roles.includes(role))return res.status(400).json({error:'Invalid role'});
  const nextTeam=role==='team_leader'?(team_group||null):null;
  if(role==='team_leader'&&!teams.includes(nextTeam))return res.status(400).json({error:'A valid team group is required for team leaders'});
  if(role===undefined&&team_group!==undefined&&team_group!==null&&!teams.includes(team_group))return res.status(400).json({error:'Invalid team group'});
  if(student_id!==undefined&&student_id!==null&&typeof student_id!=='string')return res.status(400).json({error:'Student ID must be a string'});
  if(hasEmail&&email&&!emailPattern.test(email))return res.status(400).json({error:'Enter a valid email address'});
  if(role==='admin'){
    const current=await pool.query('SELECT email FROM users WHERE id=$1::int',[req.params.id]);
    if(!current.rows[0])return res.status(404).json({error:'User not found'});
    const nextEmail=hasEmail?email:current.rows[0].email;
    if(!nextEmail)return res.status(400).json({error:'An email address is required for administrator accounts'});
  }
  if(status!==undefined&&!['active','inactive'].includes(status))return res.status(400).json({error:'Status must be active or inactive'});
  if(!await preventAdminSelfDeactivation(req,res,req.params.id,status))return;
  if (!await ensureActiveAdminRemains(req,res,req.params.id,role,status)) return;
  const updates=[],values=[];
  const addUpdate=(column,value,type='text')=>{values.push(value);updates.push(`${column}=$${values.length}::${type}`)};
  if(nameParts){
    addUpdate('first_name',nameParts.first_name);
    addUpdate('last_name',nameParts.last_name);
    addUpdate('full_name',fullNameFromParts(nameParts));
  }
  if(role!==undefined)addUpdate('role',role);
  if(role!==undefined)addUpdate('team_group',nextTeam);
  else if(team_group!==undefined)addUpdate('team_group',team_group||null);
  if(student_id!==undefined)addUpdate('student_id',student_id||null);
  if(status!==undefined)addUpdate('status',status);
  if(hasEmail)addUpdate('email',email);
  if(!updates.length)return res.status(400).json({error:'No user fields to update'});
  values.push(req.params.id);
  let rows;
  try{
    ({rows}=await pool.query(`UPDATE users SET ${updates.join(', ')} WHERE id=$${values.length}::int
      RETURNING id,username,first_name,last_name,full_name,email,role,team_group,student_id,status,must_change_password,created_at`,values));
  }catch(error){
    if(error.code==='23505'&&error.constraint==='users_email_unique')return res.status(409).json({error:'Email already exists'});
    throw error;
  }
  if(!rows[0])return res.status(404).json({error:'User not found'});
  if(hasEmail)await pool.query('DELETE FROM admin_password_reset_otps WHERE user_id=$1',[rows[0].id]);
  res.json(rows[0]);
});
app.post(['/api/admin/users/:id/reset-password','/api/users/:id/reset-password'], auth(['admin']), async (req,res) => {
  const hash=await bcrypt.hash('12345678',10);
  const {rowCount}=await pool.query('UPDATE users SET password_hash=$1,must_change_password=true WHERE id=$2',[hash,req.params.id]);
  if(!rowCount)return res.status(404).json({error:'User not found'});
  res.json({message:'Password reset to 12345678'});
});

app.get('/api/admin/overview', auth(['admin']), async (_req,res) => {
  const roles=await pool.query("SELECT role,COUNT(*)::int c FROM users GROUP BY role");
  const db=await pool.query('SELECT 1');
  const messages=await pool.query('SELECT COUNT(*)::int c FROM contact_messages');
  res.json({roles:roles.rows,database:db.rows? 'Online':'Offline',contactMessages:messages.rows[0].c});
});
app.get('/api/admin/contact-messages', auth(['admin']), async (_req,res) => {
  const {rows}=await pool.query('SELECT * FROM contact_messages ORDER BY created_at DESC'); res.json(rows);
});

// Students
app.get('/api/students', auth(['admin','manager','dean','server','student']), async (req,res) => {
  const q=(req.query.search||'').toString();
  const {rows}=await pool.query(`SELECT * FROM students WHERE $1::text='' OR full_name ILIKE '%'||$1::text||'%' OR student_id ILIKE '%'||$1::text||'%' OR department ILIKE '%'||$1::text||'%' ORDER BY full_name`,[q]);
  res.json(rows.map(student=>({
    ...student,
    status:effectiveStudentStatus(student),
    configured_status:student.status
  })));
});
app.post('/api/students', auth(['admin']), upload.single('photo'), async (req,res) => {
  const {student_id,department,campus,card_uid}=req.body;
  const faceDescriptor=req.body.face_descriptor;
  const nameParts=getNameParts(req.body);
  if(!student_id||!nameParts) return res.status(400).json({error:'Student ID, first name and last name are required'});
  if(card_uid!==undefined&&typeof card_uid!=='string')return res.status(400).json({error:'Card UID must be a string'});
  const normalizedCardUid=card_uid?.trim()||null;
  let normalizedDescriptor=null;
  if(faceDescriptor!==undefined){
    try{
      normalizedDescriptor=JSON.parse(faceDescriptor);
      if(!Array.isArray(normalizedDescriptor)||normalizedDescriptor.length!==128
        ||normalizedDescriptor.some(value=>typeof value!=='number'||!Number.isFinite(value)))
        throw new Error('Invalid face descriptor');
    }catch{
      if(req.file)await fs.promises.unlink(req.file.path);
      return res.status(400).json({error:'A valid face descriptor is required'});
    }
  }
  const fullName=fullNameFromParts(nameParts);
  const qr_code=`MAU-${student_id}`;
  try {
    const photo_path=req.file?'/uploads/'+req.file.filename:null;
    const {rows}=await pool.query(`INSERT INTO students(student_id,first_name,last_name,full_name,department,campus,status,cafe_status,qr_code,card_uid,photo_path,face_descriptor)
      VALUES($1,$2,$3,$4,$5,$6,'active','cafe',$7,$8,$9,$10) RETURNING *`,
    [student_id,nameParts.first_name,nameParts.last_name,fullName,department,campus||'Tulu Awuliya',qr_code,normalizedCardUid,photo_path,
      normalizedDescriptor?JSON.stringify(normalizedDescriptor):null]);
    res.status(201).json(rows[0]);
  } catch(e){if(e.code==='23505')return res.status(409).json({error:'Student ID, QR code, or card UID already exists'});throw e;}
});
app.patch('/api/students/:id', auth(['admin']), upload.single('photo'), async (req,res) => {
  const discardUploadedPhoto=()=>req.file?fs.promises.unlink(req.file.path):Promise.resolve();
  if(req.file&&!req.file.mimetype.startsWith('image/')){
    await discardUploadedPhoto();
    return res.status(400).json({error:'Student photo must be an image'});
  }
  const {student_id,department,card_uid}=req.body;
  const faceDescriptor=req.body.face_descriptor;
  const nameParts=getNameParts(req.body);
  if(!nameParts||typeof student_id!=='string'||!student_id.trim()||typeof department!=='string'||!department.trim()){
    await discardUploadedPhoto();
    return res.status(400).json({error:'First name, last name, student ID and department are required'});
  }
  if(card_uid!==undefined&&card_uid!==null&&typeof card_uid!=='string'){
    await discardUploadedPhoto();
    return res.status(400).json({error:'Card UID must be a string or null'});
  }
  const normalizedStudentId=student_id.trim();
  const normalizedDepartment=department.trim();
  const normalizedCardUid=typeof card_uid==='string'?card_uid.trim()||null:null;
  let normalizedDescriptor=null;
  if(faceDescriptor!==undefined){
    try{
      normalizedDescriptor=JSON.parse(faceDescriptor);
      if(!Array.isArray(normalizedDescriptor)||normalizedDescriptor.length!==128
        ||normalizedDescriptor.some(value=>typeof value!=='number'||!Number.isFinite(value)))
        throw new Error('Invalid face descriptor');
    }catch{
      await discardUploadedPhoto();
      return res.status(400).json({error:'A valid face descriptor is required'});
    }
  }
  const nextPhoto=req.file?'/uploads/'+req.file.filename:null;
  const fullName=fullNameFromParts(nameParts);
  let student;
  try {
    student=await withTransaction(async client=>{
      const current=await client.query('SELECT student_id,photo_path FROM students WHERE student_id=$1::varchar',[req.params.id]);
      if(!current.rows[0])return null;
      const {rows}=await client.query(
        `UPDATE students SET student_id=$1::varchar,first_name=$2::varchar,last_name=$3::varchar,
         full_name=$4::varchar,department=$5::varchar,card_uid=$6::varchar,qr_code=$7::varchar,
         photo_path=COALESCE($9::varchar,photo_path),
         face_descriptor=CASE WHEN $10::boolean THEN $11::text ELSE face_descriptor END
         WHERE student_id=$8::varchar RETURNING *`,
        [normalizedStudentId,nameParts.first_name,nameParts.last_name,fullName,normalizedDepartment,
          normalizedCardUid,`MAU-${normalizedStudentId}`,req.params.id,nextPhoto,
          normalizedDescriptor!==null,normalizedDescriptor?JSON.stringify(normalizedDescriptor):null]
      );
      await client.query(
        `UPDATE users SET first_name=$1::varchar,last_name=$2::varchar,full_name=$3::varchar,student_id=$4::varchar
         WHERE role='student' AND (student_id=$5::varchar OR username=$5::varchar)`,
        [nameParts.first_name,nameParts.last_name,fullName,normalizedStudentId,req.params.id]
      );
      return {student:rows[0],oldPhotoPath:current.rows[0].photo_path};
    });
  } catch(error) {
    await discardUploadedPhoto();
    if(error.code==='23505') {
      if(error.constraint==='students_card_uid_unique')return res.status(409).json({error:'That card UID is already assigned to another student'});
      if(error.constraint==='students_pkey')return res.status(409).json({error:'That student ID already exists'});
      return res.status(409).json({error:'Student ID, QR code, or card UID already exists'});
    }
    throw error;
  }
  if(!student)return res.status(404).json({error:'Student not found'});
  if(nextPhoto&&student.oldPhotoPath&&student.oldPhotoPath!==nextPhoto){
    const oldPhotoPath=path.resolve(uploadsDir,path.basename(student.oldPhotoPath));
    await fs.promises.unlink(oldPhotoPath).catch(error=>{
      if(error.code!=='ENOENT')console.error('Failed to remove old student photo:',error);
    });
  }
  res.json(student.student);
});
app.post('/api/students/import', auth(['admin']), upload.single('file'), async (req,res) => {
  if(!req.file) return res.status(400).json({error:'CSV file is required'});
  const inserted=[];
  try{
    const rows=[];
    await new Promise((resolve,reject)=>fs.createReadStream(req.file.path).pipe(csv()).on('data',row=>rows.push(row)).on('end',resolve).on('error',reject));
    for(const row of rows){
      const studentId=row.student_id||row.StudentID||row.id;
      const nameParts=getNameParts(row);
      if(!studentId||!nameParts)continue;
      const fullName=fullNameFromParts(nameParts);
      const result=await pool.query(`INSERT INTO students(student_id,first_name,last_name,full_name,department,campus,status,cafe_status,qr_code)
        VALUES($1,$2,$3,$4,$5,$6,'active','cafe',$7) ON CONFLICT(student_id) DO NOTHING`,
      [studentId,nameParts.first_name,nameParts.last_name,fullName,row.department||'',row.campus||'Tulu Awuliya','MAU-'+studentId]);
      if(result.rowCount)inserted.push(studentId);
    }
    res.json({imported:inserted.length});
  }finally{
    await fs.promises.unlink(req.file.path).catch(error=>{if(error.code!=='ENOENT')throw error});
  }
});
app.patch('/api/students/:id/status', auth(['admin']), async (req,res) => {
  const {status,reason,note,fromDate,toDate,startTime,endTime,schedule}=req.body;
  if(!['active','inactive'].includes(status))return res.status(400).json({error:'Status must be active or inactive'});
  const reasonText=typeof reason==='string'?reason.trim(): '';
  const noteText=typeof note==='string'?note.trim(): '';
  if(status==='inactive'&&!reasonText)return res.status(400).json({error:'A deactivation reason is required'});
  if(status==='inactive'&&reasonText==='Other'&&!noteText)
    return res.status(400).json({error:'A custom reason is required when Other is selected'});
  const allowedReasons=['Fasting','Medical / Leave','Card Issue','Non-Cafe (Not using cafeteria)','Graduated / Completed','Withdrawal / Dropped Out','Campus Transfer','Card Lost / Damaged','Other'];
  if(status==='inactive'&&!allowedReasons.includes(reasonText))
    return res.status(400).json({error:'Select a valid deactivation reason'});
  const scheduleType=typeof schedule==='string'?schedule:'';
  const validSchedule=['every_morning','specific','all_day'].includes(scheduleType);
  const datePattern=/^\d{4}-\d{2}-\d{2}$/;
  const timePattern=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if(status==='inactive'&&(!validSchedule||!datePattern.test(fromDate||'')||!datePattern.test(toDate||'')||fromDate>toDate))
    return res.status(400).json({error:'Select a valid date range and schedule'});
  if(status==='inactive'&&scheduleType!=='all_day'
    &&(!timePattern.test(startTime||'')||!timePattern.test(endTime||'')))
    return res.status(400).json({error:'Enter valid start and end times'});
  const normalizedStart=scheduleType==='all_day'?null:startTime;
  const normalizedEnd=scheduleType==='all_day'?null:endTime;
  const student=await withTransaction(async client=>{
    const {rows}=await client.query(`UPDATE students SET status=$1,status_reason=$2,status_note=$3,
      status_schedule=$4,status_from_date=$5,status_to_date=$6,status_start_time=$7,status_end_time=$8,
      status_changed_at=CURRENT_TIMESTAMP,status_changed_by=$9 WHERE student_id=$10
      RETURNING *,(SELECT full_name FROM users WHERE id=$9) status_changed_by_name`,
    [status,status==='inactive'?reasonText:null,status==='inactive'?noteText:(noteText||null),
      status==='inactive'?scheduleType:null,status==='inactive'?fromDate:null,status==='inactive'?toDate:null,
      status==='inactive'?normalizedStart:null,status==='inactive'?normalizedEnd:null,
      req.user.id,req.params.id]);
    if(!rows[0])return null;
    await client.query("UPDATE users SET status='active' WHERE role='student' AND (student_id=$1 OR username=$1)",[req.params.id]);
    return rows[0];
  });
  if(!student)return res.status(404).json({error:'Student not found'});
  res.json({...student,status:effectiveStudentStatus(student),configured_status:student.status});
});

// Workers
app.get('/api/workers', auth(['admin','manager','dean','team_leader']), async (req,res) => {
  let sql='SELECT * FROM workers'; const params=[];
  if(req.user.role==='team_leader'){sql+=' WHERE team_group=$1';params.push(req.user.team_group);}
  sql+=' ORDER BY full_name';
  const {rows}=await pool.query(sql,params); res.json(rows);
});
app.post('/api/workers', auth(['admin']), upload.single('photo'), async (req,res) => {
  const {team_group,phone}=req.body;
  const nameParts=getNameParts(req.body);
  const discardUploadedPhoto=()=>req.file?fs.promises.unlink(req.file.path):Promise.resolve();
  if(req.file&&!req.file.mimetype.startsWith('image/')){
    await discardUploadedPhoto();
    return res.status(400).json({error:'Worker photo must be an image'});
  }
  if(!nameParts){
    await discardUploadedPhoto();
    return res.status(400).json({error:'First name and last name are required'});
  }
  if(!Object.prototype.hasOwnProperty.call(defaultWorkerRoleByTeam,team_group)){
    await discardUploadedPhoto();
    return res.status(400).json({error:'A valid assigned team is required'});
  }
  let faceDescriptor=null;
  if(req.body.face_descriptor!==undefined){
    try{
      faceDescriptor=JSON.parse(req.body.face_descriptor);
      if(!Array.isArray(faceDescriptor)||faceDescriptor.length!==128
        ||faceDescriptor.some(value=>typeof value!=='number'||!Number.isFinite(value)))
        throw new Error('Invalid face descriptor');
    }catch{
      await discardUploadedPhoto();
      return res.status(400).json({error:'A valid face descriptor is required'});
    }
  }
  if(req.file&&!faceDescriptor){
    await discardUploadedPhoto();
    return res.status(400).json({error:'A face descriptor is required with the worker photo'});
  }
  const worker_role=defaultWorkerRoleByTeam[team_group];
  try{
    const photoPath=req.file?'/uploads/'+req.file.filename:null;
    const worker=await withTransaction(async client=>{
      const {rows}=await client.query(`INSERT INTO workers(first_name,last_name,full_name,worker_role,team_group,is_leader,workstation,phone,photo_path,face_descriptor)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
        [nameParts.first_name,nameParts.last_name,fullNameFromParts(nameParts),worker_role,team_group,false,null,phone||null,
          photoPath,faceDescriptor?JSON.stringify(faceDescriptor):null]);
      const created=rows[0];
      await client.query(`INSERT INTO worker_activity_logs
        (worker_id,worker_name,actor_user_id,actor_name,action_type,new_team_group,new_worker_role,new_is_leader)
        VALUES($1,$2,$3,$4,'registered',$5,$6,$7)`,
      [created.id,created.full_name,req.user.id,req.user.full_name||req.user.username,created.team_group,created.worker_role,created.is_leader]);
      return created;
    });
    res.status(201).json(worker);
  }catch(error){
    await discardUploadedPhoto();
    throw error;
  }
});
app.patch('/api/workers/:id', auth(['admin']), async (req,res) => {
  const {worker_role,team_group,is_leader,phone}=req.body;
  if(Object.prototype.hasOwnProperty.call(req.body,'workstation'))
    return res.status(403).json({error:'Server workstations are managed by the Server Team Leader'});
  const hasName=req.body?.first_name!==undefined||req.body?.last_name!==undefined||req.body?.full_name!==undefined;
  const nameParts=hasName?getNameParts(req.body):null;
  if(hasName&&!nameParts)return res.status(400).json({error:'First and last name are required'});
  const {rows:initialRows}=await pool.query('SELECT id,team_group FROM workers WHERE id=$1',[req.params.id]);
  const initial=initialRows[0];
  if(!initial)return res.status(404).json({error:'Worker not found'});
  const requestedTeam=team_group===undefined?initial.team_group:team_group;
  const teamsToLock=[...new Set([initial.team_group,requestedTeam].filter(Boolean))].sort();
  const result=await withTransaction(async client=>{
    for(const team of teamsToLock)
      await client.query("SELECT pg_advisory_xact_lock(hashtext('scms:team-leader:' || $1)::bigint)",[team]);
    const {rows:currentRows}=await client.query('SELECT * FROM workers WHERE id=$1 FOR UPDATE',[req.params.id]);
    const current=currentRows[0];
    if(!current)throw httpError(404,'Worker not found');
    if(current.team_group!==initial.team_group)
      throw httpError(409,'Worker team changed. Reload the worker list and try again.');
    const nextTeam=team_group===undefined?current.team_group:team_group;
    const nextRole=worker_role===undefined?current.worker_role:worker_role;
    if(nextTeam!==null&&!validWorkerTeams.includes(nextTeam))
      throw httpError(400,'Invalid worker team');
    if(!validWorkerRoles.includes(nextRole))
      throw httpError(400,'Invalid worker role');
    if(workerRoleTeams[nextRole]&&workerRoleTeams[nextRole]!==nextTeam)
      throw httpError(400,'Worker role does not match the assigned team');
    if(is_leader!==undefined&&typeof is_leader!=='boolean')
      throw httpError(400,'Team Leader must be true or false');
    const nextLeader=is_leader===undefined?Boolean(current.is_leader):is_leader;
    if(nextLeader&&!validWorkerTeams.includes(nextTeam))
      throw httpError(400,'A worker must belong to a team before becoming its Team Leader');
    let replacedLeader=null;
    if(nextLeader){
      const {rows:demoted}=await client.query(`UPDATE workers SET is_leader=false
        WHERE team_group=$1 AND is_leader=true AND id<>$2 RETURNING id,full_name,worker_role,team_group`,[nextTeam,req.params.id]);
      replacedLeader=demoted[0]||null;
      if(replacedLeader){
        await client.query(`INSERT INTO worker_activity_logs
          (worker_id,worker_name,actor_user_id,actor_name,action_type,old_team_group,new_team_group,
           old_worker_role,new_worker_role,old_is_leader,new_is_leader)
          VALUES($1,$2,$3,$4,'leader_changed',$5,$5,$6,$6,TRUE,FALSE)`,
        [replacedLeader.id,replacedLeader.full_name,req.user.id,req.user.full_name||req.user.username,
          replacedLeader.team_group,replacedLeader.worker_role]);
      }
    }
    const nextWorkstation=nextTeam==='server'?current.workstation:null;
    const nextName=nameParts||{first_name:current.first_name,last_name:current.last_name};
    const {rows}=await client.query(`UPDATE workers SET first_name=$1,last_name=$2,full_name=$3,worker_role=$4,team_group=$5,
      is_leader=$6,workstation=$7,phone=$8 WHERE id=$9 RETURNING *`,
    [nextName.first_name,nextName.last_name,fullNameFromParts(nextName),nextRole,nextTeam,
      nextLeader,nextWorkstation,phone===undefined?current.phone:phone,req.params.id]);
    const updated=rows[0];
    const roleTeamChanged=current.worker_role!==updated.worker_role||current.team_group!==updated.team_group;
    const leaderChanged=Boolean(current.is_leader)!==Boolean(updated.is_leader);
    if(roleTeamChanged||leaderChanged){
      await client.query(`INSERT INTO worker_activity_logs
        (worker_id,worker_name,actor_user_id,actor_name,action_type,old_team_group,new_team_group,
         old_worker_role,new_worker_role,old_is_leader,new_is_leader)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [updated.id,updated.full_name,req.user.id,req.user.full_name||req.user.username,
        roleTeamChanged?'role_team_changed':'leader_changed',current.team_group,updated.team_group,
        current.worker_role,updated.worker_role,Boolean(current.is_leader),Boolean(updated.is_leader)]);
    }
    return {worker:updated,replacedLeader};
  });
  res.json({worker:result.worker,replaced_leader:result.replacedLeader});
});
app.get('/api/dean/worker-activity', auth(['dean','admin']), async (_req,res)=>{
  const {rows}=await pool.query(`SELECT id,worker_id,worker_name,actor_user_id,actor_name,action_type,
      old_team_group,new_team_group,old_worker_role,new_worker_role,old_workstation,new_workstation,
      old_is_leader,new_is_leader,created_at
    FROM worker_activity_logs ORDER BY created_at DESC,id DESC`);
  res.json(rows);
});
app.patch('/api/workers/:id/face', auth(['admin']), upload.single('photo'), async (req,res)=>{
  const discardUploadedPhoto=()=>req.file?fs.promises.unlink(req.file.path):Promise.resolve();
  if(!req.file||!req.file.mimetype.startsWith('image/')){
    await discardUploadedPhoto();
    return res.status(400).json({error:'A worker photo is required'});
  }
  let faceDescriptor;
  try{
    faceDescriptor=JSON.parse(req.body.face_descriptor);
    if(!Array.isArray(faceDescriptor)||faceDescriptor.length!==128
      ||faceDescriptor.some(value=>typeof value!=='number'||!Number.isFinite(value)))
      throw new Error('Invalid face descriptor');
  }catch{
    await discardUploadedPhoto();
    return res.status(400).json({error:'A valid face descriptor is required'});
  }
  try{
    const current=await pool.query('SELECT photo_path FROM workers WHERE id=$1',[req.params.id]);
    if(!current.rows[0]){
      await discardUploadedPhoto();
      return res.status(404).json({error:'Worker not found'});
    }
    const photoPath='/uploads/'+req.file.filename;
    const {rows}=await pool.query(`UPDATE workers SET photo_path=$1,face_descriptor=$2
      WHERE id=$3 RETURNING *`,[photoPath,JSON.stringify(faceDescriptor),req.params.id]);
    if(!rows[0]){
      await discardUploadedPhoto();
      return res.status(404).json({error:'Worker not found'});
    }
    const oldPhotoPath=current.rows[0].photo_path;
    if(oldPhotoPath?.startsWith('/uploads/')&&oldPhotoPath!==photoPath){
      const oldFilePath=path.resolve(uploadsDir,path.basename(oldPhotoPath));
      await fs.promises.unlink(oldFilePath).catch(error=>{
        if(error.code!=='ENOENT')console.error('Failed to remove old worker photo:',error);
      });
    }
    res.json(rows[0]);
  }catch(error){
    await discardUploadedPhoto();
    throw error;
  }
});
app.patch('/api/leader/workers/:id/workstation', auth(['team_leader']), async (req,res) => {
  if(req.user.team_group!=='server')
    return res.status(403).json({error:'Only the Server Team Leader can assign Server workstations'});
  const {workstation}=req.body;
  if(workstation!==null&&typeof workstation!=='string')
    return res.status(400).json({error:'Workstation must be a string or null'});
  const normalizedWorkstation=typeof workstation==='string'?workstation.trim()||null:null;
  if(normalizedWorkstation&&!serverWorkstations.includes(normalizedWorkstation))
    return res.status(400).json({error:'Invalid Server Team workstation'});
  const updated=await withTransaction(async client=>{
    const {rows:currentRows}=await client.query(`SELECT * FROM workers
      WHERE id=$1 AND team_group='server' FOR UPDATE`,[req.params.id]);
    const current=currentRows[0];
    if(!current)return null;
    if(current.workstation===normalizedWorkstation)return current;
    const {rows}=await client.query(`UPDATE workers SET workstation=$1
      WHERE id=$2 RETURNING *`,[normalizedWorkstation,req.params.id]);
    const worker=rows[0];
    await client.query(`INSERT INTO worker_activity_logs
      (worker_id,worker_name,actor_user_id,actor_name,action_type,old_team_group,new_team_group,
       old_worker_role,new_worker_role,old_workstation,new_workstation,old_is_leader,new_is_leader)
      VALUES($1,$2,$3,$4,'workstation_changed',$5,$5,$6,$6,$7,$8,$9,$9)`,
    [worker.id,worker.full_name,req.user.id,req.user.full_name||req.user.username,worker.team_group,
      worker.worker_role,current.workstation,worker.workstation,Boolean(worker.is_leader)]);
    return worker;
  });
  if(!updated)return res.status(404).json({error:'Server Team worker not found'});
  res.json(updated);
});
app.delete('/api/workers/:id', auth(['admin']), async (req,res)=>{
  const {rows}=await pool.query('DELETE FROM workers WHERE id=$1 RETURNING photo_path',[req.params.id]);
  const photoPath=rows[0]?.photo_path;
  if(photoPath?.startsWith('/uploads/')){
    await fs.promises.unlink(path.resolve(uploadsDir,path.basename(photoPath))).catch(error=>{
      if(error.code!=='ENOENT')console.error('Failed to remove deleted worker photo:',error);
    });
  }
  res.status(204).end();
});

// Menus, stock, assets and attendance
app.get('/api/menus', async (_req,res)=>{const {rows}=await pool.query(`SELECT id,day_of_week,meal_type,dish_name,description
  FROM daily_menus WHERE is_current=TRUE
  ORDER BY CASE day_of_week WHEN 'Monday' THEN 1 WHEN 'Tuesday' THEN 2 WHEN 'Wednesday' THEN 3
    WHEN 'Thursday' THEN 4 WHEN 'Friday' THEN 5 WHEN 'Saturday' THEN 6 WHEN 'Sunday' THEN 7 END,
    CASE meal_type WHEN 'breakfast' THEN 1 WHEN 'lunch' THEN 2 WHEN 'dinner' THEN 3 ELSE 4 END`);res.json(rows);});
app.put('/api/menus', auth(['admin','manager']), async (req,res)=>{
  const day_of_week=typeof req.body.day_of_week==='string'?req.body.day_of_week.trim():'';
  const meal_type=typeof req.body.meal_type==='string'?req.body.meal_type.trim().toLowerCase():'';
  const dish_name=typeof req.body.dish_name==='string'?req.body.dish_name.trim():'';
  const validWeekdays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  if(!validWeekdays.includes(day_of_week)||!['breakfast','lunch','dinner'].includes(meal_type)||!dish_name)
    return res.status(400).json({error:'A valid weekday, meal period and dish name are required'});
  const description=typeof req.body.description==='string'?req.body.description.trim():'';
  const {rows}=await pool.query(`INSERT INTO daily_menus(menu_date,day_of_week,meal_type,dish_name,description,is_current)
    VALUES(NULL,$1,$2,$3,$4,TRUE)
    ON CONFLICT(day_of_week,meal_type) WHERE is_current=TRUE
    DO UPDATE SET dish_name=EXCLUDED.dish_name,description=EXCLUDED.description
    RETURNING id,day_of_week,meal_type,dish_name,description`,
  [day_of_week,meal_type,dish_name,description]);
  res.json(rows[0]);
});
app.put('/api/manager/menu/:id', auth(['manager','admin']), async (req,res)=>{
  if(!/^\d+$/.test(req.params.id))return res.status(400).json({error:'Invalid menu ID'});
  const day_of_week=typeof req.body.day_of_week==='string'?req.body.day_of_week.trim():'';
  const meal_period=req.body.meal_period||req.body.meal_type;
  const dish_name=typeof req.body.dish_name==='string'?req.body.dish_name.trim():'';
  const validWeekdays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  if(!validWeekdays.includes(day_of_week)||!['breakfast','lunch','dinner'].includes(meal_period)||!dish_name)
    return res.status(400).json({error:'A valid weekday, meal period and dish name are required'});
  const description=typeof req.body.description==='string'?req.body.description.trim():null;
  try{
    const {rows}=await pool.query(`UPDATE daily_menus SET menu_date=NULL,day_of_week=$1,meal_type=$2,dish_name=$3,
      description=COALESCE($4,description),is_current=TRUE
      WHERE id=$5 RETURNING id,day_of_week,meal_type,dish_name,description`,
    [day_of_week,meal_period,dish_name,description,req.params.id]);
    if(!rows[0])return res.status(404).json({error:'Menu entry not found'});
    res.json(rows[0]);
  }catch(e){
    if(e.code==='23505')return res.status(409).json({error:'A recurring menu already exists for that weekday and meal period'});
    if(e.code==='22P02')return res.status(400).json({error:'Invalid menu ID'});
    throw e;
  }
});
app.delete('/api/manager/menu/:id', auth(['manager','admin']), async (req,res)=>{
  if(!/^\d+$/.test(req.params.id))return res.status(400).json({error:'Invalid menu ID'});
  const cleared=await pool.query('UPDATE daily_menus SET is_current=FALSE WHERE id=$1 AND is_current=TRUE',[req.params.id]);
  if(cleared.rowCount)return res.json({ok:true});
  const result=await pool.query('DELETE FROM daily_menus WHERE id=$1 AND is_current=FALSE',[req.params.id]);
  if(!result.rowCount){
    const {rows}=await pool.query('SELECT is_current FROM daily_menus WHERE id=$1',[req.params.id]);
    if(!rows[0])return res.status(404).json({error:'Menu entry not found'});
    if(rows[0].is_current)return res.status(409).json({error:'Recurring weekday meals cannot be deleted; edit the dish instead'});
  }
  res.json({ok:true});
});
app.get('/api/food-items', auth(['admin','manager','store_property','team_leader','dean']), async (_req,res)=>{
  const {rows}=await pool.query('SELECT * FROM food_items ORDER BY item_name');res.json(rows);
});
app.get('/api/food-conversions', auth(['admin','manager','store_property','team_leader','dean']), async (_req,res)=>{
  const {rows}=await pool.query('SELECT * FROM food_conversion_settings ORDER BY item_label');
  res.json(rows);
});
app.put('/api/food-conversions/:itemKey', auth(['admin','manager']), async (req,res)=>{
  const itemKey=normalizedItemKey(req.params.itemKey);
  const factor=Number(req.body.conversion_factor);
  if(!['teff','rice','bread','general'].includes(itemKey)||!Number.isFinite(factor)||factor<=0)
    return res.status(400).json({error:'A valid conversion item and positive factor are required'});
  const label=conversionDefaults[itemKey].item_label;
  const unit=conversionDefaults[itemKey].output_unit;
  const {rows}=await pool.query(`INSERT INTO food_conversion_settings(item_key,item_label,output_unit,conversion_factor)
    VALUES($1,$2,$3,$4) ON CONFLICT(item_key) DO UPDATE SET conversion_factor=EXCLUDED.conversion_factor,updated_at=CURRENT_TIMESTAMP
    RETURNING *`,[itemKey,label,unit,factor]);
  res.json(rows[0]);
});
app.post('/api/food-items', auth(['store_property','admin']), async (req,res)=>{
  const {unit,min_alert_level,category='general'}=req.body;
  const item_name=typeof req.body.item_name==='string'?req.body.item_name.trim():'';
  if(!item_name) return res.status(400).json({error:'Item name is required'});
  if(!validFoodUnits.includes(unit))return res.status(400).json({error:'Invalid inventory unit'});
  if(!['general','raw_needs_prep','ready_ingredient','prepared_ingredient','cooked_food'].includes(category))
    return res.status(400).json({error:'Invalid inventory category'});
  const threshold=Number(min_alert_level);
  if(!Number.isFinite(threshold)||threshold<0)return res.status(400).json({error:'Low-stock threshold must be zero or greater'});
  const {rows}=await pool.query(`INSERT INTO food_items(item_name,unit,quantity,min_alert_level,category) VALUES($1,$2,0,$3,$4)
    ON CONFLICT(item_name) DO UPDATE SET unit=EXCLUDED.unit,min_alert_level=EXCLUDED.min_alert_level,category=EXCLUDED.category RETURNING *`,
    [item_name,unit,threshold,category]);res.status(201).json(rows[0]);
});
app.delete('/api/food-items/:id', auth(['store_property','admin']), async (req,res)=>{
  const result=await pool.query('DELETE FROM food_items WHERE id=$1',[req.params.id]);
  if(!result.rowCount)return res.status(404).json({error:'Food item not found'});
  res.status(204).end();
});
app.post('/api/stock/receive', auth(['store_property','admin']), async (req,res)=>{
  const itemId=req.body.food_item_id;
  const itemName=typeof req.body.item_name==='string'?req.body.item_name.trim():'';
  const unit=typeof req.body.unit==='string'?req.body.unit.trim():'';
  const quantity=Number(req.body.quantity);
  const source=typeof req.body.source==='string'?req.body.source.trim():null;
  const notes=typeof req.body.notes==='string'?req.body.notes.trim():'';
  const dateReceived=typeof req.body.date_received==='string'?req.body.date_received.trim():'';
  if(!Number.isFinite(quantity)||quantity<=0)
    return res.status(400).json({error:'A positive received quantity is required'});
  if(!validFoodUnits.includes(unit))
    return res.status(400).json({error:'Choose a valid stock unit'});
  if(source&&source.length>150)return res.status(400).json({error:'Supplier / delivery source must be 150 characters or fewer'});
  if(notes.length>2000)return res.status(400).json({error:'Notes must be 2000 characters or fewer'});
  if(dateReceived&&(!/^\d{4}-\d{2}-\d{2}$/.test(dateReceived)
    ||Number.isNaN(Date.parse(`${dateReceived}T00:00:00Z`))
    ||new Date(`${dateReceived}T00:00:00Z`).toISOString().slice(0,10)!==dateReceived))
    return res.status(400).json({error:'Date received must be a valid calendar date'});
  const existingId=itemId!==undefined&&itemId!==null&&itemId!=='';
  if(existingId&&!/^\d+$/.test(String(itemId)))
    return res.status(400).json({error:'Select a valid inventory item'});
  if(!existingId&&!itemName)return res.status(400).json({error:'Item name is required for a new inventory item'});
  if(!existingId&&itemName.length>150)return res.status(400).json({error:'Item name must be 150 characters or fewer'});
  const result=await withTransaction(async client=>{
    let item;
    if(existingId){
      const selected=await client.query('SELECT id,item_name,unit,quantity FROM food_items WHERE id=$1 FOR UPDATE',[itemId]);
      if(!selected.rowCount)throw httpError(404,'Inventory item not found');
      item=selected.rows[0];
      if(item.unit!==unit)throw httpError(409,'Received unit must match the selected inventory item unit');
    }else{
      const inserted=await client.query(`INSERT INTO food_items(item_name,unit,quantity,min_alert_level,category)
        VALUES($1,$2,0,10,'general') ON CONFLICT(item_name) DO NOTHING RETURNING id,item_name,unit,quantity`,
      [itemName,unit]);
      if(inserted.rowCount)item=inserted.rows[0];
      else{
        const found=await client.query('SELECT id,item_name,unit,quantity FROM food_items WHERE item_name=$1 FOR UPDATE',[itemName]);
        if(!found.rowCount)throw httpError(409,'The inventory item changed while receiving stock. Please retry.');
        item=found.rows[0];
        if(item.unit!==unit)throw httpError(409,'An item with that name already exists with a different unit. Select the existing item instead.');
      }
    }
    const updated=await client.query('UPDATE food_items SET quantity=quantity+$1 WHERE id=$2 RETURNING *',[quantity,item.id]);
    const movement=await client.query(`INSERT INTO food_stock_logs
      (food_item_id,movement_type,quantity,meal_type,source,log_date,notes)
      VALUES($1,'IN',$2,'general',$3,COALESCE($4::date,CURRENT_DATE),$5) RETURNING *`,
    [item.id,quantity,source||null,dateReceived||null,notes]);
    return {item:updated.rows[0],movement:movement.rows[0]};
  });
  res.status(201).json(result);
});
app.post('/api/stock/movement', auth(['store_property','admin']), async (req,res)=>{
  const {food_item_id,movement_type,quantity,meal_type,issued_to,notes}=req.body;
  if(!['IN','OUT'].includes(movement_type)||!Number.isFinite(Number(quantity))||Number(quantity)<=0)
    return res.status(400).json({error:'A valid stock movement and positive quantity are required'});
  await withTransaction(async client=>{
    const item=await client.query('SELECT id,quantity FROM food_items WHERE id=$1 FOR UPDATE',[food_item_id]);
    if(!item.rowCount)throw httpError(404,'Food item not found');
    if(movement_type==='OUT'&&Number(item.rows[0].quantity)<Number(quantity))throw httpError(409,'Insufficient stock');
    await client.query(`INSERT INTO food_stock_logs(food_item_id,movement_type,quantity,meal_type,issued_to,notes) VALUES($1,$2,$3,$4,$5,$6)`,
      [food_item_id,movement_type,quantity,meal_type||'general',issued_to||null,notes||'']);
    await client.query(`UPDATE food_items SET quantity=quantity ${movement_type==='IN'?'+':'-'} $1 WHERE id=$2`,[quantity,food_item_id]);
  });
  res.status(201).json({message:'Stock movement recorded'});
});
app.get('/api/stock/logs', auth(['admin','manager','store_property','dean']), async (_req,res)=>{
  const {rows}=await pool.query(`SELECT l.*,f.item_name,f.unit FROM food_stock_logs l JOIN food_items f ON f.id=l.food_item_id ORDER BY l.created_at DESC`);
  res.json(rows);
});

app.get('/api/attendance', auth(['manager','dean','team_leader']), async (req,res)=>{
  let sql=`SELECT a.*,w.full_name,w.team_group,w.worker_role,w.workstation FROM worker_attendance a JOIN workers w ON w.id=a.worker_id`;
  const params=[];
  if(req.user.role==='team_leader'){sql+=' WHERE w.team_group=$1';params.push(req.user.team_group);}
  sql+=' ORDER BY a.work_date DESC,w.full_name';
  const {rows}=await pool.query(sql,params);res.json(rows);
});
app.post('/api/attendance', auth(['team_leader','manager','admin']), async (req,res)=>{
  const {worker_id,shift,status,work_date}=req.body;
  const faceScan=req.body.attendance_mode==='face_scan';
  if(!Number.isSafeInteger(Number(worker_id))||Number(worker_id)<=0)
    return res.status(400).json({error:'A valid worker is required'});
  if(!['morning','afternoon','evening'].includes(shift))
    return res.status(400).json({error:'A valid shift is required'});
  if(!faceScan&&!['present','late','absent'].includes(status))
    return res.status(400).json({error:'A valid attendance status is required'});
  const {rows:workerRows}=await pool.query('SELECT id,team_group FROM workers WHERE id=$1',[worker_id]);
  if(!workerRows[0])return res.status(404).json({error:'Worker not found'});
  if(req.user.role==='team_leader'&&workerRows[0].team_group!==req.user.team_group)
    return res.status(403).json({error:'You can only mark attendance for workers in your team'});
  let attendanceStatus=status;
  let attendanceDate=work_date||new Date().toISOString().slice(0,10);
  if(faceScan){
    const localNow=addisAbabaNow(new Date());
    const shiftCutoff={morning:'08:00',afternoon:'12:00'}[shift];
    attendanceStatus=shiftCutoff&&localNow.time>=shiftCutoff?'late':'present';
    attendanceDate=localNow.date;
  }
  if(faceScan){
    const {rows}=await pool.query(`INSERT INTO worker_attendance(worker_id,work_date,shift,status) VALUES($1,$2,$3,$4)
      ON CONFLICT(worker_id,work_date,shift) DO NOTHING RETURNING *`,
      [worker_id,attendanceDate,shift,attendanceStatus]);
    if(rows[0])return res.status(201).json({...rows[0],duplicate:false});
    const existing=await pool.query(
      'SELECT * FROM worker_attendance WHERE worker_id=$1 AND work_date=$2 AND shift=$3',
      [worker_id,attendanceDate,shift]
    );
    return res.json({...existing.rows[0],duplicate:true});
  }
  const {rows}=await pool.query(`INSERT INTO worker_attendance(worker_id,work_date,shift,status) VALUES($1,$2,$3,$4)
    ON CONFLICT(worker_id,work_date,shift) DO UPDATE SET status=EXCLUDED.status RETURNING *`,
    [worker_id,attendanceDate,shift,status]);res.status(201).json(rows[0]);
});
app.get('/api/handovers', auth(['team_leader','manager','store_property','dean']), async (_req,res)=>{
  const {rows}=await pool.query('SELECT * FROM material_handovers ORDER BY handover_date DESC,created_at DESC');res.json(rows);
});
app.post('/api/handovers', auth(['team_leader','store_property']), async (req,res)=>{
  res.status(410).json({error:'Unsigned handovers are disabled. Use the signed chain-of-custody workflow.'});
});

app.get('/api/signed-handovers', auth(['store_property','team_leader','manager','dean','admin']), async (req,res)=>{
  let sql=`SELECT h.*,m.menu_date,m.day_of_week,m.meal_type AS menu_meal_type,m.dish_name AS menu_dish_name
    FROM signed_handovers h LEFT JOIN daily_menus m ON m.id=h.menu_id`;
  const params=[];
  if(req.user.role==='team_leader'){
    sql+=' WHERE h.from_group=$1 OR h.to_group=$1';
    params.push(req.user.team_group);
  }
  sql+=' ORDER BY h.chain_root_id NULLS FIRST,h.created_at,h.id';
  const {rows}=await pool.query(sql,params);
  res.json(rows);
});
app.get('/api/team-assets', auth(['team_leader','manager','dean','admin']), async (req,res)=>{
  const team=canonicalTeam(req.user.role==='team_leader'?req.user.team_group:req.query.team);
  if(!team)return res.status(400).json({error:'A valid team is required'});
  const {rows}=await pool.query(`
    SELECT a.*,aa.id assignment_id,aa.assignment_type,aa.quantity assignment_quantity,
      aa.notes assignment_notes,aa.status assignment_status,aa.signed_by_name,
      aa.signed_at,aa.created_at assigned_at
    FROM assets a
    LEFT JOIN LATERAL (
      SELECT * FROM asset_assignments
      WHERE asset_id=a.id AND LOWER(REPLACE(REPLACE(REPLACE(COALESCE(assigned_team,''),' ','_'),'-','_'),'_',''))=$1
      ORDER BY created_at DESC LIMIT 1
    ) aa ON true
    WHERE LOWER(REPLACE(REPLACE(REPLACE(COALESCE(a.assigned_team,''),' ','_'),'-','_'),'_',''))=$1
       OR (aa.assigned_team IS NOT NULL AND LOWER(REPLACE(REPLACE(REPLACE(COALESCE(aa.assigned_team,''),' ','_'),'-','_'),'_',''))=$1)
    ORDER BY aa.created_at DESC NULLS LAST,a.asset_name`,
  [normalizeTeam(team)]);
  res.json(rows);
});
app.get('/api/asset-handovers', auth(['team_leader','store_property','manager','dean','admin']), async (req,res)=>{
  let sql=`SELECT aa.*,a.serial_code,a.asset_name,a.asset_type,a.campus,a.condition_status,a.quantity asset_quantity,
      assigned_by.full_name assigned_by_name
    FROM asset_assignments aa JOIN assets a ON a.id=aa.asset_id
    LEFT JOIN users assigned_by ON assigned_by.id=aa.assigned_by_user_id`;
  const params=[];
  if(req.user.role==='team_leader'){
    sql+=" WHERE LOWER(REPLACE(REPLACE(REPLACE(COALESCE(aa.assigned_team,''),' ','_'),'-','_'),'_',''))=$1"+
      " OR LOWER(REPLACE(REPLACE(REPLACE(COALESCE(aa.from_team,''),' ','_'),'-','_'),'_',''))=$1";
    params.push(normalizeTeam(req.user.team_group));
  }
  sql+=' ORDER BY aa.created_at DESC,aa.id DESC';
  const {rows}=await pool.query(sql,params);res.json(rows);
});
app.post('/api/team-assets/:id/accept', auth(['team_leader']), async (req,res)=>{
  const result=await withTransaction(async client=>{
    const assignment=await client.query('SELECT * FROM asset_assignments WHERE id=$1 FOR UPDATE',[req.params.id]);
    if(!assignment.rowCount)throw httpError(404,'Asset handover not found');
    const row=assignment.rows[0];
    if(normalizeTeam(row.assigned_team)!==normalizeTeam(req.user.team_group))
      throw httpError(403,'This asset handover is assigned to another team');
    if(row.status!=='pending_signature')throw httpError(409,'This asset handover is not awaiting signature');
    const updated=await client.query(`UPDATE asset_assignments SET status='accepted_signed',signed_by_user_id=$1,
      signed_by_name=$2,signed_at=CURRENT_TIMESTAMP WHERE id=$3 RETURNING *`,
    [req.user.id,req.user.full_name,row.id]);
    return updated.rows[0];
  });
  res.json(result);
});
app.post('/api/signed-handovers/issue', auth(['store_property','admin']), async (req,res)=>{
  const {food_item_id,quantity,needs_preparation,target_group,notes}=req.body;
  const qty=Number(quantity);
  if(!food_item_id||!Number.isFinite(qty)||qty<=0)
    return res.status(400).json({error:'Item and positive quantity are required'});
  const needsPrep=needs_preparation===true||needs_preparation==='true';
  const destination=needsPrep?'azegaj':target_group;
  if((needsPrep&&destination!=='azegaj')||(!needsPrep&&!['cooker','bread_maker'].includes(destination)))
    return res.status(400).json({error:'Choose Azegaj for items needing preparation, or Cooker/Bread Maker for ready ingredients'});

  const handover=await withTransaction(async client=>{
    const itemResult=await client.query('SELECT id,item_name,unit,quantity FROM food_items WHERE id=$1 FOR UPDATE',[food_item_id]);
    if(!itemResult.rowCount)throw httpError(404,'Food item not found');
    const item=itemResult.rows[0];
    if(Number(item.quantity)<qty)throw httpError(409,'Insufficient stock');
    const stage=destination==='azegaj'?'store_to_azegaj':destination==='cooker'?'store_to_cooker':'store_to_bread';
    const category=needsPrep?'raw_needs_prep':'ready_ingredient';
    const menuReference='Weekly menu plan';
    const studentCount=Number(req.body.student_count||0);
    const conversion=await getConversion(client,item.item_name);
    const calculation=calculateFoodOutput(qty,item.unit,conversion.conversion_factor,studentCount);
    await client.query('UPDATE food_items SET quantity=quantity-$1 WHERE id=$2',[qty,item.id]);
    await client.query(
      `INSERT INTO food_stock_logs(food_item_id,movement_type,quantity,meal_type,issued_to,notes)
       VALUES($1,'OUT',$2,$3,$4,$5)`,
      [item.id,qty,'general',destination,notes||menuReference]
    );
    const inserted=await client.query(
      `INSERT INTO signed_handovers
        (item_name,quantity,unit,stage,from_group,to_group,item_category,menu_id,menu_reference,status,
         issued_by_user_id,issued_by_name,issued_at,sent_by_user_id,sent_by_name,sent_signed_at,notes,
         input_quantity,input_unit,output_quantity,output_unit,conversion_factor,student_count,per_student,distribution_status)
       VALUES($1,$2,$3,$4,'store',$5,$6,$7,$8,'pending_signature',$9,$10,CURRENT_TIMESTAMP,$9,$10,CURRENT_TIMESTAMP,$11,
         $2,$3,$12,$13,$14,$15,$16,'not_started')
       RETURNING *`,
      [item.item_name,qty,item.unit,stage,destination,category,null,menuReference,req.user.id,req.user.full_name,notes||null,
        calculation.outputQuantity,conversion.output_unit,conversion.conversion_factor,studentCount,calculation.perStudent]
    );
    const row=inserted.rows[0];
    const rooted=await client.query('UPDATE signed_handovers SET chain_root_id=$1 WHERE id=$1 RETURNING *',[row.id]);
    return rooted.rows[0];
  });
  res.status(201).json(handover);
});

app.post('/api/signed-handovers/:id/accept', auth(['team_leader']), async (req,res)=>{
  const accepted=await withTransaction(async client=>{
    const result=await client.query('SELECT * FROM signed_handovers WHERE id=$1 FOR UPDATE',[req.params.id]);
    if(!result.rowCount)throw httpError(404,'Handover not found');
    const handover=result.rows[0];
    if(handover.to_group!==req.user.team_group)throw httpError(403,'This handover is assigned to another team');
    if(!['pending_acceptance','pending_signature','pending_sign'].includes(handover.status))throw httpError(409,'This handover is not awaiting acceptance');
    const update=await client.query(
      `UPDATE signed_handovers SET status='accepted_signed',accepted_by_name=$1,accepted_signed_at=CURRENT_TIMESTAMP
       WHERE id=$2 RETURNING *`,
      [req.user.full_name,handover.id]
    );
    return update.rows[0];
  });
  res.json(accepted);
});

app.post('/api/signed-handovers/:id/forward', auth(['team_leader']), async (req,res)=>{
  const itemName=typeof req.body.item_name==='string'?req.body.item_name.trim():'';
  const quantity=Number(req.body.quantity);
  const unit=req.body.unit;
  const outputQuantity=Number(req.body.output_quantity);
  const studentCount=Number(req.body.student_count||0);
  if(!itemName||!Number.isFinite(quantity)||quantity<=0||!validFoodUnits.includes(unit))
    return res.status(400).json({error:'Item name, valid unit and positive quantity are required'});
  const forwarded=await withTransaction(async client=>{
    const result=await client.query('SELECT * FROM signed_handovers WHERE id=$1 FOR UPDATE',[req.params.id]);
    if(!result.rowCount)throw httpError(404,'Handover not found');
    const source=result.rows[0];
    const fromGroup=req.user.team_group;
    if(source.to_group!==fromGroup)throw httpError(403,'This handover is assigned to another team');
    if(source.status!=='accepted_signed')throw httpError(409,'Accept and sign the incoming handover before forwarding');

    let toGroup,stage,itemCategory;
    if(fromGroup==='azegaj'){
      toGroup=req.body.target_group;
      if(!['cooker','bread_maker'].includes(toGroup))throw httpError(400,'Prepared items must go to Cooker or Bread Maker');
      stage=toGroup==='cooker'?'azegaj_to_cooker':'azegaj_to_bread';
      itemCategory='prepared_ingredient';
    }else if(fromGroup==='cooker'){
      toGroup='server';stage='cooker_to_server';itemCategory='cooked_food';
    }else if(fromGroup==='bread_maker'){
      toGroup='server';stage='bread_to_server';itemCategory='cooked_food';
    }else{
      throw httpError(403,'This team cannot forward materials');
    }

    const effectiveStudentCount=studentCount||Number(source.student_count||0);
    const conversion=await getConversion(client,itemName);
    const calculated=calculateFoodOutput(quantity,unit,conversion.conversion_factor,effectiveStudentCount);
    const finalOutput=Number.isFinite(outputQuantity)&&outputQuantity>0?outputQuantity:calculated.outputQuantity;
    const inserted=await client.query(
      `INSERT INTO signed_handovers
        (chain_root_id,parent_handover_id,item_name,quantity,unit,stage,from_group,to_group,item_category,
         menu_id,menu_reference,status,sent_by_user_id,sent_by_name,sent_signed_at,notes,
         input_quantity,input_unit,output_quantity,output_unit,conversion_factor,student_count,per_student,distribution_status)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'pending_signature',$12,$13,CURRENT_TIMESTAMP,$14,
         $4,$5,$15,$16,$17,$18,$19,'not_started')
       RETURNING *`,
      [source.chain_root_id||source.id,source.id,itemName,quantity,unit,stage,fromGroup,toGroup,itemCategory,
        source.menu_id,source.menu_reference,req.user.id,req.user.full_name,req.body.notes||null,
        finalOutput,conversion.output_unit,conversion.conversion_factor,effectiveStudentCount,effectiveStudentCount?finalOutput/effectiveStudentCount:0]
    );
    await client.query("UPDATE signed_handovers SET status='completed_forwarded' WHERE id=$1",[source.id]);
    return inserted.rows[0];
  });
  res.status(201).json(forwarded);
});

app.post('/api/signed-handovers/:id/distribute', auth(['team_leader','server']), async (req,res)=>{
  const distributed=Number(req.body.distributed_quantity);
  if(!Number.isFinite(distributed)||distributed<0)
    return res.status(400).json({error:'A valid distributed quantity is required'});
  const result=await withTransaction(async client=>{
    const current=await client.query('SELECT * FROM signed_handovers WHERE id=$1 FOR UPDATE',[req.params.id]);
    if(!current.rowCount)throw httpError(404,'Handover not found');
    const row=current.rows[0];
    if(req.user.role==='team_leader'&&row.to_group!==req.user.team_group)
      throw httpError(403,'This handover is assigned to another team');
    if(row.to_group!=='server'||row.status!=='accepted_signed')
      throw httpError(409,'Accept the server handover before recording distribution');
    const expected=Number(row.output_quantity||0);
    const variance=Math.round((distributed-expected)*100)/100;
    const status=variance<0?'shortfall':variance>0?'surplus':'on_track';
    const updated=await client.query(`UPDATE signed_handovers SET distributed_quantity=$1,variance_quantity=$2,
      distribution_status=$3 WHERE id=$4 RETURNING *`,
    [distributed,variance,status,row.id]);
    return updated.rows[0];
  });
  res.json(result);
});

// Meal verification, waste and feedback
app.post(['/api/checker/verify','/api/meal-verify','/api/gate/device-verify'], auth(['server','checker','team_leader','admin']), async (req,res)=>{
  if(req.user.role==='team_leader'&&req.user.team_group!=='server')return res.status(403).json({error:'Only the server team leader can verify meals'});
  const rawIdentifier=req.body.identifier??req.body.card_uid??req.body.cardUid??req.body.uid
    ??req.body.card_no??req.body.card_number??req.body.rfid_uid??req.body.qr_code??req.body.student_id;
  const identifier=typeof rawIdentifier==='string'?rawIdentifier.trim():'';
  const rawMealType=req.body.meal_type??req.body.meal_period;
  const mealType=typeof rawMealType==='string'?rawMealType.trim().toLowerCase():'';
  if(!identifier)return res.status(400).json({ok:false,gate_action:'LOCK_GATE',message:'Scan a card, QR code, or enter a student ID'});
  if(!['breakfast','lunch','dinner'].includes(mealType))return res.status(400).json({ok:false,gate_action:'LOCK_GATE',message:'Invalid meal period'});
  const menu=await pool.query(
    `SELECT dish_name FROM daily_menus WHERE is_current=TRUE AND meal_type=$1
      AND day_of_week=CASE EXTRACT(ISODOW FROM CURRENT_DATE)::int
        WHEN 1 THEN 'Monday' WHEN 2 THEN 'Tuesday' WHEN 3 THEN 'Wednesday'
        WHEN 4 THEN 'Thursday' WHEN 5 THEN 'Friday' WHEN 6 THEN 'Saturday' WHEN 7 THEN 'Sunday'
      END LIMIT 1`,
    [mealType]
  );
  const todayDish=menu.rows[0]?.dish_name||'No menu scheduled';
  const outcome=await withTransaction(async client=>{
    const {rows}=await client.query(
      `SELECT * FROM students
       WHERE LOWER(BTRIM(COALESCE(qr_code,'')))=LOWER($1::text)
          OR LOWER(BTRIM(COALESCE(student_id,'')))=LOWER($1::text)
          OR LOWER(BTRIM(COALESCE(card_uid,'')))=LOWER($1::text)
       ORDER BY CASE WHEN LOWER(BTRIM(student_id))=LOWER($1::text) THEN 0
                     WHEN LOWER(BTRIM(card_uid))=LOWER($1::text) THEN 1 ELSE 2 END
       LIMIT 1`,
      [identifier]
    );
    const student=rows[0];
    if(!student)return {kind:'not_found'};
    const effectiveStatus=effectiveStudentStatus(student);
    if(effectiveStatus!=='active')return {kind:'inactive',student:{...student,status:effectiveStatus,configured_status:student.status}};
    if(student.cafe_status==='non_cafe')return {kind:'non_cafe',student};
    const inserted=await client.query(
      `INSERT INTO meal_logs(student_id,meal_type,meal_date,verified_by)
       VALUES($1,$2,CURRENT_DATE,$3)
       ON CONFLICT(student_id,meal_type,meal_date) DO NOTHING
       RETURNING id`,
      [student.student_id,mealType,req.user.id]
    );
    if(!inserted.rows[0])return {kind:'already_served',student};
    return {kind:'success',student};
  });
  if(outcome.kind==='not_found')return res.status(404).json({ok:false,gate_action:'LOCK_GATE',status_code:'NOT_FOUND',message:'GATE LOCKED: Student Not Found'});
  if(outcome.kind==='inactive')return res.status(403).json({
    ok:false,gate_action:'LOCK_GATE',status_code:'INACTIVE',
    message:'GATE LOCKED: Student Account Inactive',
    inactive_reason:outcome.student.status_reason||null,
    inactive_note:outcome.student.status_note||null,
    student:outcome.student,today_dish:todayDish
  });
  if(outcome.kind==='non_cafe')return res.status(403).json({
    ok:false,gate_action:'LOCK_GATE',status_code:'NON_CAFE',
    message:'GATE LOCKED: Student Is Not Cafe Eligible',student:outcome.student,today_dish:todayDish
  });
  if(outcome.kind==='already_served')return res.status(409).json({
    ok:false,gate_action:'LOCK_GATE',status_code:'ALREADY_SERVED',
    message:'GATE LOCKED: Already Served This Meal Period',student:outcome.student,today_dish:todayDish
  });
  res.json({ok:true,gate_action:'OPEN_GATE',message:'GATE OPEN — ALLOWED',student:outcome.student,today_dish:todayDish});
});
app.get('/api/meal-summary', auth(['server','checker','team_leader','manager','dean','admin']), async (req,res)=>{
  if(req.user.role==='team_leader'&&req.user.team_group!=='server')return res.status(403).json({error:'Only the server team leader can view meal verification totals'});
  const {rows}=await pool.query(`SELECT COUNT(*)::int total,
    COUNT(*) FILTER (WHERE meal_type='breakfast')::int breakfast,
    COUNT(*) FILTER (WHERE meal_type='lunch')::int lunch,
    COUNT(*) FILTER (WHERE meal_type='dinner')::int dinner
    FROM meal_logs WHERE meal_date=CURRENT_DATE`);
  res.json(rows[0]);
});
app.get('/api/manager/meal-attendance', auth(['manager','dean','admin']), async (req,res)=>{
  const date=typeof req.query.date==='string'?req.query.date:'';
  const parsedDate=new Date(`${date}T00:00:00.000Z`);
  const mealType=typeof req.query.meal_type==='string'?req.query.meal_type.trim().toLowerCase():'';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(parsedDate.getTime())||parsedDate.toISOString().slice(0,10)!==date)
    return res.status(400).json({error:'A valid meal date is required'});
  if(!['breakfast','lunch','dinner'].includes(mealType))
    return res.status(400).json({error:'A valid meal period is required'});
  const {rows}=await pool.query(`SELECT s.student_id,s.full_name,s.department,s.cafe_status,s.qr_code,
      $2::varchar AS meal_type,m.verified_at AS served_at,(m.student_id IS NOT NULL) AS served
    FROM students s
    LEFT JOIN meal_logs m ON m.student_id=s.student_id AND m.meal_date=$1::date AND m.meal_type=$2
    ORDER BY s.full_name,s.student_id`,[date,mealType]);
  res.json(rows);
});
app.get('/api/waste', auth(['manager','dean','server','checker','team_leader','admin']), async (_req,res)=>{
  if(_req.user.role==='team_leader'&&_req.user.team_group!=='server')return res.status(403).json({error:'Only the server team leader can view serving waste'});
  const {rows}=await pool.query('SELECT * FROM meal_waste_logs ORDER BY log_date DESC,created_at DESC');res.json(rows);
});
app.post('/api/waste', auth(['server','checker','team_leader','manager','admin']), async (req,res)=>{
  if(req.user.role==='team_leader'&&req.user.team_group!=='server')return res.status(403).json({error:'Only the server team leader can record serving waste'});
  const {meal_type,prepared_portions,served_portions,wasted_kg,notes,log_date}=req.body;
  if(!['breakfast','lunch','dinner'].includes(meal_type))return res.status(400).json({error:'Invalid meal period'});
  const amounts=[prepared_portions,served_portions,wasted_kg].map(Number);
  if(amounts.some(value=>!Number.isFinite(value)||value<0))return res.status(400).json({error:'Waste quantities must be zero or greater'});
  const {rows}=await pool.query(`INSERT INTO meal_waste_logs(log_date,meal_type,prepared_portions,served_portions,wasted_kg,notes,recorded_by)
    VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,[log_date||new Date().toISOString().slice(0,10),meal_type,amounts[0],amounts[1],amounts[2],notes||'',req.user.id]);
  res.status(201).json(rows[0]);
});
app.get('/api/feedback', auth(['manager','dean','student','admin']), async (req,res)=>{
  let sql='SELECT f.*,s.full_name FROM feedbacks f LEFT JOIN students s ON s.student_id=f.student_id';
  const params=[];
  if(req.user.role==='student'){sql+=' WHERE f.student_id=$1';params.push(req.user.student_id);}
  sql+=' ORDER BY f.created_at DESC';
  const {rows}=await pool.query(sql,params);res.json(rows);
});
app.post('/api/feedback', auth(['student','admin']), async (req,res)=>{
  const student_id=req.user.student_id||req.body.student_id;
  if(!student_id)return res.status(400).json({error:'Student account is not linked to a student ID'});
  const {meal_type,food_quality,food_quantity,worker_service,comment}=req.body;
  try{
    const {rows}=await pool.query(`INSERT INTO feedbacks(student_id,meal_type,food_quality,food_quantity,worker_service,comment)
      VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,[student_id,meal_type,food_quality,food_quantity,worker_service,comment||'']);
    res.status(201).json(rows[0]);
  }catch(e){if(e.code==='23505')return res.status(409).json({error:'Feedback already submitted for this meal today'});throw e;}
});

// Assets and replacements
app.get('/api/assets', auth(['store_property','manager','dean','team_leader','admin']), async (_req,res)=>{
  const {rows}=await pool.query('SELECT * FROM assets ORDER BY asset_name');res.json(rows);
});
app.post('/api/assets', auth(['store_property','admin']), async (req,res)=>{
  const providedSerial=typeof req.body.serial_code==='string'?req.body.serial_code.trim():'';
  const serial_code=providedSerial||`ESIC-${Date.now()}-${Math.random().toString(36).slice(2,8).toUpperCase()}`;
  const {asset_number,asset_name,brand,asset_type,campus,purchase_date,condition_status}=req.body;
  const quantity=Number(req.body.quantity??1);
  if(!asset_name||!Number.isSafeInteger(quantity)||quantity<0)
    return res.status(400).json({error:'Asset name and a valid quantity are required'});
  try{
    const asset=await withTransaction(async client=>{
      const {rows}=await client.query(`INSERT INTO assets(serial_code,asset_number,asset_name,brand,asset_type,campus,purchase_date,condition_status,quantity,assigned_team)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'unassigned') RETURNING *`,
      [serial_code,asset_number||null,asset_name,brand||null,asset_type||null,campus||'Tulu Awuliya',purchase_date||null,condition_status||'good',quantity]);
      return rows[0];
    });
    res.status(201).json(asset);
  }catch(e){if(e.code==='23505')return res.status(409).json({error:'Serial code already exists'});throw e;}
});
app.patch('/api/assets/:id/assignment', auth(['store_property','admin']), async (req,res)=>{
  if(!/^\d+$/.test(req.params.id))return res.status(400).json({error:'Invalid asset ID'});
  const assignedTeam=canonicalTeam(req.body.assigned_team);
  if(!assignedTeam)
    return res.status(400).json({error:'A real worker team is required'});
  const result=await withTransaction(async client=>{
    const asset=await client.query('SELECT id,quantity,assigned_team FROM assets WHERE id=$1 FOR UPDATE',[req.params.id]);
    if(!asset.rowCount)throw httpError(404,'Asset not found');
    const updated=await client.query('UPDATE assets SET assigned_team=$1 WHERE id=$2 RETURNING *',[assignedTeam,req.params.id]);
    if(asset.rows[0].assigned_team===assignedTeam)
      return updated.rows[0];
    await client.query(`INSERT INTO asset_assignments(asset_id,assigned_team,from_team,assigned_by_user_id,assignment_type,quantity,notes,status)
      VALUES($1,$2,$3,$4,'reassignment',$5,$6,'pending_signature')`,
    [req.params.id,assignedTeam,asset.rows[0].assigned_team,req.user.id,asset.rows[0].quantity||1,req.body.notes||null]);
    return updated.rows[0];
  });
  res.json(result);
});
app.get('/api/damage-reports', auth(['team_leader','manager','store_property','dean','admin']), async (req,res)=>{
  const {rows}=await pool.query(`SELECT d.*,a.asset_name,a.serial_code,a.asset_number,r.status,r.id request_id,r.manager_notes,r.store_notes,r.dean_remarks
    FROM asset_damage_reports d JOIN assets a ON a.id=d.asset_id LEFT JOIN replacement_requests r ON r.damage_report_id=d.id
    ORDER BY d.created_at DESC`);res.json(rows);
});
app.post('/api/damage-reports', auth(['team_leader','admin']), upload.single('photo'), async (req,res)=>{
  if(!req.file)return res.status(400).json({error:'Photo evidence is required'});
  const {asset_id,reason,notes}=req.body;
  if(!Number.isSafeInteger(Number(asset_id))||Number(asset_id)<=0)
    return res.status(400).json({error:'A valid asset is required'});
  if(typeof reason!=='string'||!reason.trim())
    return res.status(400).json({error:'Damage reason is required'});
  await withTransaction(async client=>{
    const asset=await client.query('SELECT id FROM assets WHERE id=$1',[asset_id]);
    if(!asset.rowCount)throw httpError(404,'Asset not found');
    const dr=await client.query(`INSERT INTO asset_damage_reports(asset_id,reported_by_role,team_group,reason,notes,photo_path)
      VALUES($1,'team_leader',$2,$3,$4,$5) RETURNING id`,[asset_id,req.user.team_group,reason||'',notes||'', '/uploads/'+req.file.filename]);
    await client.query('UPDATE assets SET condition_status=\'damaged\' WHERE id=$1',[asset_id]);
    await client.query(`INSERT INTO replacement_requests(damage_report_id,status) VALUES($1,'pending_manager')`,[dr.rows[0].id]);
  });
  res.status(201).json({message:'Damage report submitted'});
});
const listReplacementRequests = async (req,res)=>{
  let sql=`SELECT r.*,d.asset_id,d.reason,d.notes,d.photo_path,d.team_group,a.asset_name,a.serial_code,a.asset_number,a.quantity,a.assigned_team
    FROM replacement_requests r JOIN asset_damage_reports d ON d.id=r.damage_report_id JOIN assets a ON a.id=d.asset_id`;
  const params=[];
  if(req.user.role==='manager')sql+=' WHERE r.status=\'pending_manager\'';
  if(req.user.role==='store_property')sql+=' WHERE r.status=\'pending_store\'';
  if(req.user.role==='dean')sql+=' WHERE r.status IN (\'out_of_stock\',\'escalated_to_dean\',\'dean_approved\',\'rejected\',\'purchased\')';
  sql+=' ORDER BY r.requested_at DESC';
  const {rows}=await pool.query(sql,params);res.json(rows);
};
app.get('/api/replacements', auth(['manager','store_property','dean','admin']), listReplacementRequests);
app.get('/api/dean/replacements', auth(['dean']), listReplacementRequests);
app.post('/api/replacements/:id/action', auth(['manager','store_property','dean']), async (req,res)=>{
  const {action,notes,replacement_asset_id}=req.body; const id=req.params.id;
  if(req.user.role==='manager'){
    const status=action==='forward'?'pending_store':action==='reject'?'rejected':null;
    if(!status)return res.status(400).json({error:'Invalid manager action'});
    const result=await pool.query(`UPDATE replacement_requests SET status=$1,manager_notes=$2
      WHERE id=$3 AND status='pending_manager' RETURNING *`,[status,notes||'',id]);
    if(!result.rowCount)return res.status(404).json({error:'Pending manager replacement request not found'});
    return res.json({message:'Replacement request updated'});
  }
  if(req.user.role==='store_property'){
    if(action==='issue'){
      if(!replacement_asset_id)return res.status(400).json({error:'Select a replacement asset from store'});
      const result=await withTransaction(async client=>{
        const request=await client.query(`SELECT r.*,d.asset_id,d.team_group FROM replacement_requests r
          JOIN asset_damage_reports d ON d.id=r.damage_report_id WHERE r.id=$1 FOR UPDATE`,[id]);
        if(!request.rowCount||request.rows[0].status!=='pending_store')throw httpError(404,'Pending store replacement request not found');
        const replacement=await client.query(`SELECT * FROM assets WHERE id=$1 FOR UPDATE`,[replacement_asset_id]);
        if(!replacement.rowCount)throw httpError(404,'Replacement asset not found');
        const asset=replacement.rows[0];
        if(asset.condition_status!=='good'||asset.assigned_team!=='unassigned'||Number(asset.quantity)<=0)
          throw httpError(409,'Selected asset is not available in store');
        const team=request.rows[0].team_group;
        await client.query(`UPDATE assets SET assigned_team=$1,quantity=GREATEST(quantity-1,0) WHERE id=$2`,
          [team,replacement_asset_id]);
        await client.query(`UPDATE assets SET condition_status='replaced' WHERE id=$1`,[request.rows[0].asset_id]);
        await client.query(`INSERT INTO asset_assignments(asset_id,assigned_team,from_team,assigned_by_user_id,assignment_type,quantity,notes)
          VALUES($1,$2,'unassigned',$3,'replacement_issue',1,$4)`,
        [replacement_asset_id,team,req.user.id,notes||'Replacement issued from store']);
        const updated=await client.query(`UPDATE replacement_requests SET status='fulfilled_from_store',store_notes=$1
          WHERE id=$2 RETURNING *`,[notes||'',id]);
        return updated.rows[0];
      });
      return res.json({message:'Replacement issued from store',request:result});
    }
    if(action==='out_of_stock'||action==='escalate'){
      const result=await pool.query(`UPDATE replacement_requests SET status='out_of_stock',store_notes=$1
        WHERE id=$2 AND status='pending_store' RETURNING *`,[notes||'Out of stock in Store',id]);
      if(!result.rowCount)return res.status(404).json({error:'Pending store replacement request not found'});
      return res.json({message:'Out-of-stock request sent to Dean',request:result.rows[0]});
    }
    return res.status(400).json({error:'Invalid store action'});
  }
  if(req.user.role==='dean'){
    const status=action==='approve'?'dean_approved':action==='reject'?'rejected':null;
    if(!status)return res.status(400).json({error:'Invalid Dean action'});
    const result=await pool.query(`UPDATE replacement_requests SET status=$1,dean_remarks=$2
      WHERE id=$3 AND status IN ('escalated_to_dean','out_of_stock') RETURNING *`,
    [status,notes||'',id]);
    if(!result.rowCount)return res.status(404).json({error:'Pending Dean replacement request not found'});
    return res.json({message:'Dean decision recorded'});
  }
  return res.status(403).json({error:'Insufficient permissions'});
});

app.get('/api/reports/summary', auth(['admin','dean','manager','store_property']), async (_req,res)=>{
  const [stockIn,stockOut,students,served,servedStudents,waste,work,signed,pending,replacements]=await Promise.all([
    pool.query("SELECT COALESCE(SUM(quantity),0)::float c FROM food_stock_logs WHERE movement_type='IN'"),
    pool.query("SELECT COALESCE(SUM(quantity),0)::float c FROM food_stock_logs WHERE movement_type='OUT'"),
    pool.query("SELECT COUNT(*)::int c FROM students WHERE cafe_status='cafe' AND status='active'"),
    pool.query('SELECT COUNT(*)::int c FROM meal_logs WHERE meal_date=CURRENT_DATE'),
    pool.query('SELECT COUNT(DISTINCT student_id)::int c FROM meal_logs WHERE meal_date=CURRENT_DATE'),
    pool.query('SELECT COALESCE(SUM(wasted_kg),0)::float c FROM meal_waste_logs WHERE log_date=CURRENT_DATE'),
    pool.query('SELECT COUNT(*)::int c FROM worker_attendance WHERE work_date=CURRENT_DATE'),
    pool.query("SELECT COUNT(*)::int c FROM signed_handovers WHERE status IN ('accepted_signed','completed_forwarded')"),
    pool.query("SELECT COUNT(*)::int c FROM signed_handovers WHERE status IN ('pending_acceptance','pending_signature','pending_sign')"),
    pool.query("SELECT COUNT(*)::int c FROM replacement_requests WHERE status IN ('escalated_to_dean','out_of_stock')")
  ]);
  const cafeStudents=students.rows[0].c;
  const servedStudentCount=servedStudents.rows[0].c;
  res.json({
    stockIn:stockIn.rows[0].c,stockOut:stockOut.rows[0].c,cafeStudents,
    servedToday:served.rows[0].c,servedStudentsToday:servedStudentCount,
    absentToday:Math.max(cafeStudents-servedStudentCount,0),
    wasteToday:waste.rows[0].c,workSummary:work.rows[0].c,
    signedHandovers:signed.rows[0].c,pendingHandovers:pending.rows[0].c,
    escalatedReplacements:replacements.rows[0].c
  });
});

app.use((err,_req,res,_next)=>{console.error(err);res.status(err.status||500).json({error:err.message||'Server error'});});
const port=Number(process.env.PORT||5000);
initDb()
  .then(() => {
    app.listen(port,'0.0.0.0',()=>console.log(`SCMS backend listening on http://127.0.0.1:${port}`));
  })
  .catch(error => {
    console.error('Database initialization failed:', error);
    process.exit(1);
  });
