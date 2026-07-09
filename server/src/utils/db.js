/**
 * SQLite 数据库
 * 存储文件记录和任务记录
 */

const Database = require('better-sqlite3')
const path = require('path')
const fs = require('fs')

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'pdf-toolbox.db')

// 确保 data 目录存在
const dataDir = path.dirname(DB_PATH)
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

const db = new Database(DB_PATH)

// 启用 WAL 模式提升并发性能
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

// 建表
db.exec(`
  CREATE TABLE IF NOT EXISTS files (
    id TEXT PRIMARY KEY,
    original_name TEXT NOT NULL,
    stored_path TEXT NOT NULL,
    mime_type TEXT,
    size INTEGER,
    created_at DATETIME DEFAULT (datetime('now')),
    expires_at DATETIME DEFAULT (datetime('now', '+7 days'))
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    input_file_ids TEXT,
    output_file_id TEXT,
    options TEXT,
    progress INTEGER DEFAULT 0,
    error_msg TEXT,
    created_at DATETIME DEFAULT (datetime('now')),
    updated_at DATETIME DEFAULT (datetime('now'))
  );
`)

// 预编译语句（提升性能）
const stmts = {
  insertFile: db.prepare(`
    INSERT INTO files (id, original_name, stored_path, mime_type, size)
    VALUES (@id, @original_name, @stored_path, @mime_type, @size)
  `),
  getFile: db.prepare('SELECT * FROM files WHERE id = ?'),
  deleteFile: db.prepare('DELETE FROM files WHERE id = ?'),
  cleanExpiredFiles: db.prepare("DELETE FROM files WHERE expires_at < datetime('now')"),

  insertTask: db.prepare(`
    INSERT INTO tasks (id, type, input_file_ids, options)
    VALUES (@id, @type, @input_file_ids, @options)
  `),
  updateTask: db.prepare(`
    UPDATE tasks SET status = @status, output_file_id = @output_file_id,
    progress = @progress, error_msg = @error_msg, updated_at = datetime('now')
    WHERE id = @id
  `),
  getTask: db.prepare('SELECT * FROM tasks WHERE id = ?'),
  cleanOldTasks: db.prepare("DELETE FROM tasks WHERE created_at < datetime('now', '-7 days')")
}

module.exports = { db, stmts }
