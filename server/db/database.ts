/**
 * PRYORA Relational Database Management Layer
 * 
 * Implemented with WebAssembly SQLite (sql.js) persisted directly to disk (data/pryora.db).
 * Features:
 * - Foreign key constraints enabled
 * - ACID transactions
 * - Typed parameters
 * - Automatic disk synchronization
 * - Schema migrations
 * - JSON and binary backup/restore
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import initSqlJs, { Database as SqlJsDatabase, SqlJsStatic } from 'sql.js';

export type PersistenceMode = 'disk-atomic' | 'tmp-ephemeral' | 'remote-kv' | 'remote-blob';

let sqlStatic: SqlJsStatic | null = null;
let dbInstance: SqlJsDatabase | null = null;
let initPromise: Promise<SqlJsDatabase> | null = null;
let inTransaction = false;
let dbDirty = false;
let lastSyncedHash = '';
let lastRemoteSyncAt = 0;
let warnedEphemeral = false;

const isVercel = Boolean(process.env.VERCEL);
const SOURCE_DB_FILE = path.join(process.cwd(), 'data', 'pryora.db');
const DATA_DIR = process.env.PRYORA_DATA_DIR
  ? path.resolve(process.env.PRYORA_DATA_DIR)
  : isVercel
    ? path.join('/tmp', 'pryora-data')
    : path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'pryora.db');

const KV_DB_KEY = 'pryora:sqlite:db:v1';
const KV_HASH_KEY = 'pryora:sqlite:db:v1:hash';
const BLOB_PATHNAME = 'pryora/pryora.db';

function getKvConfig(): { url: string; token: string } | null {
  const url = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').trim();
  const token = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (url && token) return { url: url.replace(/\/+$/, ''), token };
  return null;
}

function getBlobToken(): string | null {
  const token = (process.env.BLOB_READ_WRITE_TOKEN || '').trim();
  return token || null;
}

export function getPersistenceMode(): PersistenceMode {
  if (getKvConfig()) return 'remote-kv';
  if (getBlobToken()) return 'remote-blob';
  return isVercel ? 'tmp-ephemeral' : 'disk-atomic';
}

function sha256Hex(buf: Uint8Array | Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function kvCommand<T = unknown>(args: string[]): Promise<T | null> {
  const kv = getKvConfig();
  if (!kv) return null;
  const resp = await fetch(kv.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${kv.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });
  if (!resp.ok) {
    throw new Error(`KV REST error (${resp.status})`);
  }
  const data = (await resp.json()) as { result?: T };
  return data.result ?? null;
}

async function loadRemoteDbBytes(): Promise<{ bytes: Buffer; hash: string } | null> {
  const mode = getPersistenceMode();
  if (mode === 'remote-kv') {
    const b64 = await kvCommand<string>(['GET', KV_DB_KEY]);
    if (!b64 || typeof b64 !== 'string') return null;
    const bytes = Buffer.from(b64, 'base64');
    return { bytes, hash: sha256Hex(bytes) };
  }

  if (mode === 'remote-blob') {
    const token = getBlobToken();
    if (!token) return null;
    const listResp = await fetch(
      `https://blob.vercel-storage.com?prefix=${encodeURIComponent(BLOB_PATHNAME)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!listResp.ok) return null;
    const listData = (await listResp.json()) as { blobs?: Array<{ pathname: string; url: string }> };
    const match = listData.blobs?.find(b => b.pathname === BLOB_PATHNAME) || listData.blobs?.[0];
    if (!match?.url) return null;
    const fileResp = await fetch(match.url, { cache: 'no-store' });
    if (!fileResp.ok) return null;
    const bytes = Buffer.from(await fileResp.arrayBuffer());
    return { bytes, hash: sha256Hex(bytes) };
  }

  return null;
}

async function saveRemoteDbBytes(bytes: Buffer, hash: string): Promise<void> {
  const mode = getPersistenceMode();
  if (mode === 'remote-kv') {
    const b64 = bytes.toString('base64');
    await kvCommand(['SET', KV_DB_KEY, b64]);
    await kvCommand(['SET', KV_HASH_KEY, hash]);
    return;
  }

  if (mode === 'remote-blob') {
    const token = getBlobToken();
    if (!token) return;
    const resp = await fetch(`https://blob.vercel-storage.com/${BLOB_PATHNAME}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'x-api-version': '7',
        'x-content-type': 'application/octet-stream',
        'x-add-random-suffix': '0',
        'x-allow-overwrite': '1',
      },
      body: new Uint8Array(bytes),
    });
    if (!resp.ok) {
      throw new Error(`Vercel Blob upload error (${resp.status})`);
    }
  }
}

/**
 * On serverless platforms (e.g. Vercel), refreshes the in-memory SQLite instance
 * from remote persistent storage if another instance has written newer data.
 */
export async function syncRemoteDbIfStale(): Promise<void> {
  const mode = getPersistenceMode();
  if (mode !== 'remote-kv' && mode !== 'remote-blob') return;
  if (!dbInstance || !sqlStatic || dbDirty) return;

  const now = Date.now();
  if (now - lastRemoteSyncAt < 1500) return;
  lastRemoteSyncAt = now;

  try {
    if (mode === 'remote-kv') {
      const remoteHash = await kvCommand<string>(['GET', KV_HASH_KEY]);
      if (!remoteHash || remoteHash === lastSyncedHash) return;
    }

    const remote = await loadRemoteDbBytes();
    if (!remote || remote.hash === lastSyncedHash) return;

    const nextDb = new sqlStatic.Database(remote.bytes);
    nextDb.run('PRAGMA foreign_keys = ON;');
    nextDb.run('PRAGMA journal_mode = MEMORY;');
    runMigrations(nextDb);

    dbInstance.close();
    dbInstance = nextDb;
    lastSyncedHash = remote.hash;
    writeLocalDbFile(remote.bytes);
  } catch (err) {
    console.warn('Could not sync remote SQLite snapshot:', err);
  }
}

/**
 * Flushes pending SQLite mutations to remote persistent storage before
 * a serverless function invocation completes.
 */
export async function flushRemoteDb(): Promise<void> {
  const mode = getPersistenceMode();
  if ((mode !== 'remote-kv' && mode !== 'remote-blob') || !dbInstance || !dbDirty) {
    return;
  }

  try {
    const bytes = Buffer.from(dbInstance.export());
    const hash = sha256Hex(bytes);
    if (hash === lastSyncedHash) {
      dbDirty = false;
      return;
    }
    await saveRemoteDbBytes(bytes, hash);
    lastSyncedHash = hash;
    lastRemoteSyncAt = Date.now();
    dbDirty = false;
  } catch (err) {
    console.error('Failed to flush SQLite database to remote storage:', err);
  }
}

function writeLocalDbFile(bytes: Uint8Array | Buffer): void {
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(tmpFile, bytes);
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.error('Failed to persist database atomically to disk:', err);
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // Ignore cleanup error
    }
  }
}

export async function initDatabase(): Promise<SqlJsDatabase> {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (!fs.existsSync(DATA_DIR)) {
      try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      } catch (e) {
        console.warn('Could not create data directory, falling back to memory/tmp:', e);
      }
    }

    const mode = getPersistenceMode();
    if (mode === 'tmp-ephemeral' && !warnedEphemeral) {
      warnedEphemeral = true;
      console.warn(
        'PRYORA: Running on Vercel with ephemeral /tmp SQLite storage. ' +
          'Set KV_REST_API_URL + KV_REST_API_TOKEN (Upstash/Vercel KV) or BLOB_READ_WRITE_TOKEN (Vercel Blob) ' +
          'for persistent cross-instance storage.'
      );
    }

    // If in Vercel environment and seed DB exists, copy into /tmp
    if (isVercel && fs.existsSync(SOURCE_DB_FILE) && !fs.existsSync(DB_FILE)) {
      try {
        fs.copyFileSync(SOURCE_DB_FILE, DB_FILE);
      } catch (e) {
        console.warn('Could not copy seed database to /tmp:', e);
      }
    }

    const SQL = await initSqlJs({
      useOldExtensionFunctions: false,
      locateFile: (file: string) => {
        const wasmPath = path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', file);
        if (fs.existsSync(wasmPath)) {
          return wasmPath;
        }
        return file;
      },
    });
    sqlStatic = SQL;

    let loadedFromRemote = false;
    if (mode === 'remote-kv' || mode === 'remote-blob') {
      try {
        const remote = await loadRemoteDbBytes();
        if (remote) {
          dbInstance = new SQL.Database(remote.bytes);
          lastSyncedHash = remote.hash;
          lastRemoteSyncAt = Date.now();
          loadedFromRemote = true;
        }
      } catch (err) {
        console.warn('Failed to load remote SQLite snapshot, falling back to local/seed:', err);
      }
    }

    if (!loadedFromRemote) {
      if (fs.existsSync(DB_FILE)) {
        try {
          const fileBuffer = fs.readFileSync(DB_FILE);
          dbInstance = new SQL.Database(fileBuffer);
        } catch (err) {
          console.error('Failed to load existing database file, creating fresh:', err);
          dbInstance = new SQL.Database();
        }
      } else if (fs.existsSync(SOURCE_DB_FILE)) {
        try {
          const fileBuffer = fs.readFileSync(SOURCE_DB_FILE);
          dbInstance = new SQL.Database(fileBuffer);
        } catch {
          dbInstance = new SQL.Database();
        }
      } else {
        dbInstance = new SQL.Database();
      }
    }

    // Enforce foreign key constraints
    dbInstance.run('PRAGMA foreign_keys = ON;');
    dbInstance.run('PRAGMA journal_mode = MEMORY;');

    // Run migrations
    runMigrations(dbInstance);

    // Save initialized DB atomically and sync to remote if not already loaded from remote
    persistDb();
    if (!loadedFromRemote && (mode === 'remote-kv' || mode === 'remote-blob')) {
      await flushRemoteDb();
    } else {
      dbDirty = false;
    }

    return dbInstance;
  })();

  try {
    return await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

export function getDb(): SqlJsDatabase {
  if (!dbInstance) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return dbInstance;
}

/**
 * Atomic disk persistence: writes to a temporary file in the same directory
 * and renames into place so a crash mid-write cannot truncate or corrupt pryora.db.
 */
export function persistDb(): void {
  if (!dbInstance || inTransaction) return;
  const data = dbInstance.export();
  writeLocalDbFile(Buffer.from(data));
  dbDirty = true;
}

export function checkDbHealth(): {
  ok: boolean;
  persistenceMode: PersistenceMode;
  fileExists: boolean;
} {
  const mode = getPersistenceMode();
  try {
    const db = getDb();
    const stmt = db.prepare('SELECT 1 as ok');
    try {
      stmt.step();
    } finally {
      stmt.free();
    }
    return {
      ok: true,
      persistenceMode: mode,
      fileExists: fs.existsSync(DB_FILE),
    };
  } catch {
    return {
      ok: false,
      persistenceMode: mode,
      fileExists: fs.existsSync(DB_FILE),
    };
  }
}

/**
 * Permanently removes a user account and every associated financial record.
 */
export function deleteUserAccountData(userId: string): void {
  transaction(() => {
    run('DELETE FROM sessions WHERE user_id = ?', [userId]);
    run('DELETE FROM receipts WHERE user_id = ?', [userId]);
    run(
      `DELETE FROM transaction_splits
       WHERE transaction_id IN (SELECT id FROM transactions WHERE user_id = ?)`,
      [userId]
    );
    run('DELETE FROM transactions WHERE user_id = ?', [userId]);
    run('DELETE FROM recurring_rules WHERE user_id = ?', [userId]);
    run('DELETE FROM budgets WHERE user_id = ?', [userId]);
    run('DELETE FROM goal_contributions WHERE user_id = ?', [userId]);
    run('DELETE FROM goals WHERE user_id = ?', [userId]);
    run('DELETE FROM categories WHERE user_id = ?', [userId]);
    run('DELETE FROM accounts WHERE user_id = ?', [userId]);
    run('DELETE FROM audit_logs WHERE user_id = ?', [userId]);
    run('UPDATE feedback_submissions SET user_id = NULL WHERE user_id = ?', [userId]);
    run('DELETE FROM users WHERE id = ?', [userId]);
  });
}

function runMigrations(db: SqlJsDatabase): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      display_name TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      locale TEXT NOT NULL DEFAULT 'en-IN',
      date_format TEXT NOT NULL DEFAULT 'DD/MM/YYYY',
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      initial_balance_minor INTEGER NOT NULL DEFAULT 0,
      current_balance_minor INTEGER NOT NULL DEFAULT 0,
      institution TEXT,
      color TEXT,
      icon TEXT,
      credit_limit_minor INTEGER DEFAULT 0,
      statement_day INTEGER,
      due_day INTEGER,
      minimum_payment_minor INTEGER DEFAULT 0,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      parent_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      icon TEXT,
      color TEXT,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recurring_rules (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
      category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
      type TEXT NOT NULL,
      merchant TEXT NOT NULL,
      amount_minor INTEGER NOT NULL,
      frequency TEXT NOT NULL,
      next_expected_date TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_subscription INTEGER NOT NULL DEFAULT 0,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
      to_account_id TEXT REFERENCES accounts(id) ON DELETE RESTRICT,
      category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
      type TEXT NOT NULL,
      amount_minor INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      merchant TEXT NOT NULL,
      date TEXT NOT NULL,
      notes TEXT,
      tags TEXT,
      receipt_url TEXT,
      recurring_rule_id TEXT REFERENCES recurring_rules(id) ON DELETE SET NULL,
      is_split INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transaction_splits (
      id TEXT PRIMARY KEY,
      transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
      category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
      amount_minor INTEGER NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS receipts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      transaction_id TEXT REFERENCES transactions(id) ON DELETE SET NULL,
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      data_base64 TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS budgets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
      amount_minor INTEGER NOT NULL,
      period TEXT NOT NULL DEFAULT 'monthly',
      month TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS goals (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      target_amount_minor INTEGER NOT NULL,
      current_amount_minor INTEGER NOT NULL DEFAULT 0,
      target_date TEXT,
      category TEXT,
      color TEXT,
      icon TEXT,
      is_completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS goal_contributions (
      id TEXT PRIMARY KEY,
      goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount_minor INTEGER NOT NULL,
      date TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      details TEXT,
      timestamp TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feedback_submissions (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      reply_email TEXT,
      category TEXT NOT NULL DEFAULT 'general',
      subject TEXT NOT NULL DEFAULT '',
      rating INTEGER,
      message TEXT NOT NULL,
      page_context TEXT,
      email_delivered INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    -- Create indexes for speed and integrity
    CREATE INDEX IF NOT EXISTS idx_tx_user_date ON transactions(user_id, date);
    CREATE INDEX IF NOT EXISTS idx_tx_account ON transactions(account_id);
    CREATE INDEX IF NOT EXISTS idx_tx_category ON transactions(category_id);
    CREATE INDEX IF NOT EXISTS idx_accounts_user ON accounts(user_id);
    CREATE INDEX IF NOT EXISTS idx_budgets_user ON budgets(user_id);
    CREATE INDEX IF NOT EXISTS idx_goals_user ON goals(user_id);
    CREATE INDEX IF NOT EXISTS idx_recurring_user ON recurring_rules(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
    CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback_submissions(created_at);
  `);

  // Safe additive migration for existing databases created before subject column existed
  try {
    db.run(`ALTER TABLE feedback_submissions ADD COLUMN subject TEXT NOT NULL DEFAULT ''`);
  } catch {
    // Column already exists
  }
}

/**
 * Executes a parameterized SQL query and returns an array of objects.
 */
export function query<T = any>(sql: string, params: (string | number | null | undefined)[] = []): T[] {
  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    if (params.length > 0) {
      stmt.bind(params.map(p => (p === undefined ? null : p)));
    }
    const results: T[] = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject() as unknown as T);
    }
    return results;
  } finally {
    stmt.free();
  }
}

/**
 * Executes a query and returns the first row or null.
 */
export function queryOne<T = any>(sql: string, params: (string | number | null | undefined)[] = []): T | null {
  const rows = query<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Executes an INSERT / UPDATE / DELETE statement.
 */
export function run(sql: string, params: (string | number | null | undefined)[] = []): void {
  const db = getDb();
  db.run(sql, params.map(p => (p === undefined ? null : p)));
  if (!inTransaction) {
    persistDb();
  }
}

/**
 * Executes a block inside an ACID transaction.
 */
export function transaction<T>(fn: () => T): T {
  const db = getDb();
  if (inTransaction) {
    return fn();
  }
  inTransaction = true;
  db.run('BEGIN TRANSACTION;');
  try {
    const result = fn();
    db.run('COMMIT;');
    inTransaction = false;
    persistDb();
    return result;
  } catch (err) {
    try {
      db.run('ROLLBACK;');
    } catch {
      // Transaction may have already been aborted/rolled back
    }
    inTransaction = false;
    console.error('Transaction execution failure:', err);
    throw err;
  }
}

/**
 * Seeds default categories for a new user.
 */
export function seedDefaultCategories(userId: string): void {
  const defaults = [
    { name: 'Food & Dining', type: 'expense', icon: 'Utensils', color: '#F97316' },
    { name: 'Housing & Rent', type: 'expense', icon: 'Home', color: '#3B82F6' },
    { name: 'Utilities & Bills', type: 'expense', icon: 'Zap', color: '#EAB308' },
    { name: 'Transportation', type: 'expense', icon: 'Car', color: '#6366F1' },
    { name: 'Shopping & Essentials', type: 'expense', icon: 'ShoppingBag', color: '#EC4899' },
    { name: 'Entertainment & Leisure', type: 'expense', icon: 'Film', color: '#8B5CF6' },
    { name: 'Health & Medical', type: 'expense', icon: 'HeartPulse', color: '#EF4444' },
    { name: 'Personal & Care', type: 'expense', icon: 'Smile', color: '#14B8A6' },
    { name: 'Subscriptions', type: 'expense', icon: 'RotateCw', color: '#06B6D4' },
    { name: 'Travel & Holidays', type: 'expense', icon: 'Plane', color: '#F59E0B' },
    { name: 'Education & Learning', type: 'expense', icon: 'GraduationCap', color: '#10B981' },
    { name: 'Investments & Savings', type: 'expense', icon: 'TrendingUp', color: '#84CC16' },
    { name: 'Other Expense', type: 'expense', icon: 'MoreHorizontal', color: '#64748B' },
    // Income
    { name: 'Salary', type: 'income', icon: 'Briefcase', color: '#10B981' },
    { name: 'Freelance & Consulting', type: 'income', icon: 'Laptop', color: '#06B6D4' },
    { name: 'Investments & Dividends', type: 'income', icon: 'TrendingUp', color: '#8B5CF6' },
    { name: 'Business Income', type: 'income', icon: 'Building2', color: '#3B82F6' },
    { name: 'Refunds & Reimbursements', type: 'income', icon: 'RotateCcw', color: '#F97316' },
    { name: 'Other Income', type: 'income', icon: 'DollarSign', color: '#64748B' },
  ];

  const now = new Date().toISOString();
  for (const cat of defaults) {
    const id = `cat_${Math.random().toString(36).substring(2, 11)}_${Date.now().toString(36)}`;
    run(
      `INSERT INTO categories (id, user_id, name, type, icon, color, is_archived, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
      [id, userId, cat.name, cat.type, cat.icon, cat.color, now]
    );
  }
}
