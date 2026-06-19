const path = require('path');
const { app } = require('electron');
const Database = require('better-sqlite3');
const { SCHEMA_SQL } = require('./schema');

let db = null;

function getDB() {
  if (db) return db;
  
  const userDataPath = app ? app.getPath('userData') : path.join(process.cwd(), 'data');
  const dbPath = path.join(userDataPath, 'smartpos.db');
  
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('synchronous = NORMAL');
  db.pragma('cache_size = 10000');
  
  // Create all tables
  db.exec(SCHEMA_SQL);
  
  return db;
}

function closeDB() {
  if (db) { db.close(); db = null; }
}

module.exports = { getDB, closeDB };
