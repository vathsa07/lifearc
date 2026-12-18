import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { freshState } from './engine.js';

const scryptAsync = promisify(scrypt);
const DUMMY_SALT = randomBytes(16);
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000;
export const AVATARS = ['ember','iris','jade'];

export function openDb(path) {
  if(path !== ':memory:') mkdirSync(dirname(path), {recursive:true, mode:0o700});
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_salt BLOB NOT NULL,
      password_hash BLOB NOT NULL,
      state_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires_at);
    CREATE INDEX IF NOT EXISTS session_user ON sessions(user_id);
  `);
  if(path !== ':memory:') chmodSync(path, 0o600);
  return db;
}

export function publicUser(row) {
  return {id:row.id, name:row.name, email:row.email};
}
export function getUserState(row) {
  return JSON.parse(row.state_json);
}
export function byEmail(db,email) {
  return db.prepare('SELECT * FROM users WHERE email=?').get(email) || null;
}
export function byId(db,id) {
  return db.prepare('SELECT * FROM users WHERE id=?').get(id) || null;
}

export function initialState(name, avatar) {
  const state = freshState();
  state.profile = {name,avatar,consent:true};
  return state;
}

export async function passwordDigest(password, salt) {
  return await scryptAsync(password, salt, 64, {
    N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024,
  });
}
export async function matchesPassword(row, password) {
  // Perform equivalent work for absent users to avoid a fast failure path.
  const expected = row ? Buffer.from(row.password_hash) : Buffer.alloc(64);
  const actual = await passwordDigest(password, row ? row.password_salt : DUMMY_SALT);
  return timingSafeEqual(actual, expected) && !!row;
}
export async function createUser(db,{name,email,password,avatar}) {
  const salt = randomBytes(16), hash = await passwordDigest(password,salt);
  const id=randomUUID(), state = initialState(name,avatar);
  db.prepare('INSERT INTO users(id,name,email,password_salt,password_hash,state_json,created_at) VALUES(?,?,?,?,?,?,?)')
    .run(id,name,email,salt,hash,JSON.stringify(state),Date.now());
  return byId(db,id);
}
export function writeState(db,id,state) {
  // A single update keeps display name, used by guilds, and personal profile aligned.
  db.prepare('UPDATE users SET name=?,state_json=? WHERE id=?').run(state.profile.name,JSON.stringify(state),id);
}
function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}
export function startSession(db,id) {
  const token=randomBytes(32).toString('base64url'), now=Date.now();
  db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(now);
  db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)')
    .run(tokenHash(token),id,now+SESSION_TTL);
  return token;
}
export function getSessionUser(db,token) {
  if(typeof token!=='string'||!/^[a-zA-Z0-9_-]{43}$/.test(token)) return null;
  return db.prepare('SELECT users.* FROM sessions JOIN users ON sessions.user_id=users.id WHERE token_hash=? AND expires_at>?')
    .get(tokenHash(token),Date.now()) || null;
}
export function stopSession(db,token) {
  if(typeof token==='string'&&/^[a-zA-Z0-9_-]{43}$/.test(token)) {
    db.prepare('DELETE FROM sessions WHERE token_hash=?').run(tokenHash(token));
  }
}
export function deleteUser(db,id) {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('DELETE FROM users WHERE id=?').run(id);
    // Memberships and posts cascade through guild foreign keys. Remove empty guilds.
    if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='guild_members'").get()) {
      db.exec('DELETE FROM guilds WHERE NOT EXISTS (SELECT 1 FROM guild_members WHERE guild_members.guild_id=guilds.id)');
    }
    db.exec('COMMIT');
  } catch (err) { db.exec('ROLLBACK'); throw err; }
}
