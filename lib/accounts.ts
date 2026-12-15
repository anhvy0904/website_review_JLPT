import { randomBytes, randomUUID, scrypt, createHash, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import type { Client, Row } from '@libsql/client';
import { createClient as createRemote } from '@libsql/client/http';

export const SESSION_SECONDS = 14 * 24 * 60 * 60;
export type Profile = {
  id: string;
  name: string;
  email: string;
  goal: string;
  createdAt: number;
};

export function accountConfigured() {
  const url = process.env.TURSO_DATABASE_URL;
  const token = process.env.TURSO_AUTH_TOKEN;
  if (!url && !token) return !process.env.VERCEL;
  return !!url && /^(libsql|https):\/\//.test(url) && !!token;
}

let connection: Promise<Client> | undefined;
async function initialize() {
  if (!accountConfigured()) throw new Error('Missing account database configuration');
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) mkdirSync('.jlpt-data', { recursive: true });
  const db = url
    ? createRemote({ url, authToken: process.env.TURSO_AUTH_TOKEN })
    : (await import('@libsql/client/sqlite3')).createClient({ url: 'file:.jlpt-data/accounts.db' });
  await db.batch([
    `CREATE TABLE IF NOT EXISTS learners (
       id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
       salt TEXT NOT NULL, password_hash TEXT NOT NULL,
       goal TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS learner_sessions (
       digest TEXT PRIMARY KEY, learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
       expires_at INTEGER NOT NULL
    )`,
    'CREATE INDEX IF NOT EXISTS session_expiry ON learner_sessions(expires_at)',
    `CREATE TABLE IF NOT EXISTS account_limits (
       bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL, resets_at INTEGER NOT NULL
    )`,
  ], 'write');
  return db;
}
function database() {
  return connection ??= initialize().catch(error => {
    connection = undefined;
    throw error;
  });
}

function digest(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

export async function allowAttempt(ip: string, email: string) {
  const db = await database();
  const now = Date.now();
  const results = await db.batch([
    { sql: 'DELETE FROM account_limits WHERE resets_at <= ?', args: [now] },
    ...['ip:' + ip, 'email:' + email].map(key => ({
      sql: `INSERT INTO account_limits VALUES (?, 1, ?)
            ON CONFLICT(bucket) DO UPDATE SET hits = hits + 1 RETURNING hits`,
      args: [digest(key), now + 60000],
    })),
  ], 'write');
  return Number(results[1].rows[0].hits) <= 30 && Number(results[2].rows[0].hits) <= 8;
}

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, hash) => err ? reject(err) : resolve(hash));
  });
}

function profile(row: Row): Profile {
  return {
    id: String(row.id), email: String(row.email), name: String(row.name),
    goal: String(row.goal), createdAt: Number(row.created_at),
  };
}

export async function authenticate(email: string, password: string, name?: string) {
  const db = await database();
  const token = randomBytes(32).toString('hex');
  const now = Date.now();
  const id = randomUUID();
  const statements = [];
  let learner: string = id;
  if (name !== undefined) {
    const salt = randomBytes(16).toString('hex');
    const hash = (await derive(password, salt)).toString('hex');
    statements.push({
      sql: `INSERT INTO learners(id, email, name, salt, password_hash, created_at)
            VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING`,
      args: [id, email, name, salt, hash, now],
    });
  } else {
    const { rows: [row] } = await db.execute({
      sql: 'SELECT id, salt, password_hash FROM learners WHERE email = ?', args: [email],
    });
    const hash = await derive(password, String(row?.salt ?? randomBytes(16).toString('hex')));
    if (!row || !timingSafeEqual(hash, Buffer.from(String(row.password_hash), 'hex'))) return null;
    learner = String(row.id);
  }
  // The new UUID is only present if registration succeeded, even for concurrent requests.
  const results = await db.batch([
    ...statements,
    { sql: 'DELETE FROM learner_sessions WHERE expires_at <= ?', args: [now] },
    {
      sql: `INSERT INTO learner_sessions SELECT ?, id, ? FROM learners WHERE id = ?`,
      args: [digest(token), now + SESSION_SECONDS * 1000, learner],
    },
    { sql: 'SELECT id, email, name, goal, created_at FROM learners WHERE id = ?', args: [learner] },
  ], 'write');
  const row = results[results.length - 1].rows[0];
  return row ? { token, user: profile(row) } : null;
}

export async function readProfile(token?: string, edit?: Pick<Profile, 'id' | 'name' | 'goal'>) {
  if (!token) return null;
  const db = await database();
  const session = 'SELECT learner_id FROM learner_sessions WHERE digest = ? AND expires_at > ?';
  const values = [digest(token), Date.now()];
  const { rows: [row] } = await db.execute(edit ? {
    sql: `UPDATE learners SET name = ?, goal = ? WHERE id = ? AND id = (${session})
          RETURNING id, email, name, goal, created_at`,
    args: [edit.name, edit.goal, edit.id, ...values],
  } : {
    sql: `SELECT id, email, name, goal, created_at FROM learners WHERE id = (${session})`,
    args: values,
  });
  return row ? profile(row) : null;
}

export async function signOut(token?: string) {
  if (!token) return;
  const db = await database();
  await db.execute({ sql: 'DELETE FROM learner_sessions WHERE digest = ?', args: [digest(token)] });
}
