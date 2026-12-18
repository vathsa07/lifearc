import { randomBytes, randomUUID } from 'node:crypto';

const MAX_MEMBERS = 8;
const MAX_FEED = 50;
const POST_INTERVAL_MS = 10 * 60 * 1000;
const MAX_POSTS_PER_INTERVAL = 5;

class GuildError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function fail(status, message) { throw new GuildError(status, message); }
function safeText(value, label, max) {
  if (typeof value !== 'string') fail(400, `${label} is required.`);
  const text = value.normalize('NFC').trim().replace(/\s+/g, ' ');
  if (!text || Array.from(text).length > max || /[\p{Cc}\p{Cf}]/u.test(text)) {
    fail(400, `${label} must contain 1–${max} printable characters.`);
  }
  // Avoid contact information and externally hosted content in this closed pilot.
  // These checks are deliberately not presented as general-purpose moderation.
  if (/(?:https?:\/\/|www\.|mailto:|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[ ().+-]*){10,})/iu.test(text)) {
    fail(400, 'Do not share links or personal contact/identity information in guilds.');
  }
  return text;
}
function membership(db, userId) {
  return db.prepare('SELECT guild_id AS guildId FROM guild_members WHERE user_id = ?').get(userId);
}
function requireMembership(db, id) {
  const member = membership(db, id);
  if (!member) fail(403, 'Join a guild before sharing progress.');
  return member;
}
function currentGuild(db, userId) {
  const member = membership(db, userId);
  if (!member) return { guild: null };
  const guild = db.prepare('SELECT id,name,goal,invite_code AS inviteCode FROM guilds WHERE id=?').get(member.guildId);
  if (!guild) return { guild: null };
  const members = db.prepare(`SELECT u.id,u.name FROM guild_members m JOIN users u ON u.id=m.user_id
    WHERE m.guild_id=? ORDER BY m.joined_at,u.id`).all(guild.id);
  const feed = db.prepare(`SELECT p.id,p.text,p.day,p.author_id AS authorId,u.name AS authorName
    FROM guild_posts p JOIN users u ON u.id=p.author_id WHERE p.guild_id=?
    ORDER BY p.created_at DESC,p.id DESC LIMIT ?`).all(guild.id, MAX_FEED);
  return { guild: { ...guild, members, feed } };
}
function today(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(now).map(p => [p.type,p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
function newCode(db) {
  for (let i = 0; i < 8; i++) {
    const code = randomBytes(5).toString('hex').toUpperCase();
    if (!db.prepare('SELECT 1 FROM guilds WHERE invite_code=?').get(code)) return code;
  }
  fail(503, 'Unable to create an invitation right now. Please try again.');
}

export function initGuild(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS guilds (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      goal TEXT NOT NULL,
      invite_code TEXT NOT NULL UNIQUE,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS guild_members (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      guild_id TEXT NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
      joined_at INTEGER NOT NULL,
      UNIQUE(guild_id,user_id)
    );
    CREATE INDEX IF NOT EXISTS guild_members_guild ON guild_members(guild_id);
    CREATE TABLE IF NOT EXISTS guild_posts (
      id TEXT PRIMARY KEY,
      guild_id TEXT NOT NULL,
      author_id TEXT NOT NULL,
      text TEXT NOT NULL,
      day TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY(guild_id,author_id) REFERENCES guild_members(guild_id,user_id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS guild_posts_feed ON guild_posts(guild_id,created_at DESC);
    CREATE INDEX IF NOT EXISTS guild_posts_author_time ON guild_posts(author_id,created_at DESC);
    CREATE TABLE IF NOT EXISTS guild_post_events (
      id INTEGER PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS guild_post_events_user_time ON guild_post_events(user_id,created_at);
    CREATE INDEX IF NOT EXISTS guild_post_events_time ON guild_post_events(created_at);
    CREATE TRIGGER IF NOT EXISTS guilds_delete_empty AFTER DELETE ON guild_members
      WHEN NOT EXISTS(SELECT 1 FROM guild_members WHERE guild_id=OLD.guild_id)
      BEGIN DELETE FROM guilds WHERE id=OLD.guild_id; END;
  `);
}

const POST_ROUTES = new Set(['/api/guild/create','/api/guild/join','/api/guild/leave',
  '/api/guild/post','/api/guild/deletepost']);

/** Only authenticated callers can read or modify their current private guild.
 * This function receives a JSON body parsed by the HTTP server. It owns no network or session state.
 */
export async function handleGuild({ req, res, url, db, user, body, send }) {
  const path = url.pathname;
  if (path !== '/api/guild' && !POST_ROUTES.has(path)) return false;
  try {
    if (!user || typeof user.id !== 'string') fail(401, 'Sign in first.');
    if (path === '/api/guild') {
      if (req.method !== 'GET') fail(405,'Use GET to read your guild.');
      send(200,currentGuild(db,user.id));
      return true;
    }
    if (req.method !== 'POST') fail(405,'Use POST for guild changes.');
    if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400,'A JSON object is required.');

    db.exec('BEGIN IMMEDIATE');
    let result;
    try {
      const now = Date.now();
      if (path === '/api/guild/create') {
        if (membership(db,user.id)) fail(409,'Leave your existing guild before creating another.');
        const name = safeText(body.name,'Guild name',30);
        const goal = safeText(body.goal,'Shared goal',100);
        const id = randomUUID();
        db.prepare('INSERT INTO guilds(id,name,goal,invite_code,created_at) VALUES(?,?,?,?,?)')
          .run(id,name,goal,newCode(db),now);
        db.prepare('INSERT INTO guild_members(user_id,guild_id,joined_at) VALUES(?,?,?)').run(user.id,id,now);
      } else if (path === '/api/guild/join') {
        if (typeof body.code !== 'string' || !/^[0-9A-F]{10}$/i.test(body.code.trim())) fail(400,'Enter the 10-character invite code.');
        const group = db.prepare('SELECT id FROM guilds WHERE invite_code=?').get(body.code.trim().toUpperCase());
        if (!group) fail(404,'Invite code not found.');
        const existing = membership(db,user.id);
        if (existing && existing.guildId !== group.id) fail(409,'Leave your existing guild before joining another.');
        if (!existing) {
          const count = db.prepare('SELECT COUNT(*) AS n FROM guild_members WHERE guild_id=?').get(group.id).n;
          if (Number(count) >= MAX_MEMBERS) fail(409,'This guild already has eight members.');
          db.prepare('INSERT INTO guild_members(user_id,guild_id,joined_at) VALUES(?,?,?)').run(user.id,group.id,now);
        }
      } else if (path === '/api/guild/leave') {
        // Cascading FK removes this member's shared posts; trigger removes an empty guild.
        db.prepare('DELETE FROM guild_members WHERE user_id=?').run(user.id);
      } else if (path === '/api/guild/post') {
        const member = requireMembership(db,user.id);
        const text = safeText(body.text,'Progress entry',280);
        db.prepare('DELETE FROM guild_post_events WHERE created_at<=?').run(now-POST_INTERVAL_MS);
        const count = db.prepare('SELECT COUNT(*) AS n FROM guild_post_events WHERE user_id=?').get(user.id).n;
        if (Number(count) >= MAX_POSTS_PER_INTERVAL) fail(429,'You have shared five entries recently. Try again later.');
        db.prepare('INSERT INTO guild_posts(id,guild_id,author_id,text,day,created_at) VALUES(?,?,?,?,?,?)')
          .run(randomUUID(),member.guildId,user.id,text,today(new Date(now)),now);
        db.prepare('INSERT INTO guild_post_events(user_id,created_at) VALUES(?,?)').run(user.id,now);
      } else if (path === '/api/guild/deletepost') {
        const member = requireMembership(db,user.id);
        if (typeof body.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.id)) fail(400,'A valid post ID is required.');
        const post = db.prepare('SELECT author_id AS authorId FROM guild_posts WHERE id=? AND guild_id=?').get(body.id,member.guildId);
        if (!post) fail(404,'Progress entry not found.');
        if (post.authorId !== user.id) fail(403,'Only the author can remove this entry.');
        db.prepare('DELETE FROM guild_posts WHERE id=? AND guild_id=? AND author_id=?').run(body.id,member.guildId,user.id);
      }
      result = currentGuild(db,user.id);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    send(200,result);
  } catch (error) {
    if (error instanceof GuildError) send(error.status,{ error:error.message });
    else {
      // The caller handles infrastructure errors without leaking SQLite details to clients.
      throw error;
    }
  }
  return true;
}
