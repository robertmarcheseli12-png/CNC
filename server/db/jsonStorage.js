const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// In-memory locks per collection for concurrency safety
const collectionLocks = new Map();

function getFilePath(collectionName) {
  return path.join(DATA_DIR, `${collectionName}.json`);
}

/**
 * Synchronous read from collection JSON file.
 * Automatically migrates legacy items missing 'userId'.
 */
function readCollection(collectionName) {
  const filePath = getFilePath(collectionName);
  if (!fs.existsSync(filePath)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const items = JSON.parse(raw || '[]');
    
    // Legacy data auto-migration for tasks and boards missing userId
    if (collectionName === 'tasks' || collectionName === 'boards' || collectionName === 'projects') {
      let needsMigration = false;
      const migrated = items.map(item => {
        if (!item.userId) {
          needsMigration = true;
          return { ...item, userId: 'usr_demo_cnc_01' };
        }
        return item;
      });
      if (needsMigration) {
        writeCollection(collectionName, migrated);
        return migrated;
      }
    }

    return items;
  } catch (err) {
    console.error(`Erro ao ler coleção ${collectionName}:`, err);
    return [];
  }
}

/**
 * Write data to collection file safely with atomic rename.
 */
function writeCollection(collectionName, data) {
  const filePath = getFilePath(collectionName);
  const tempPath = `${filePath}.tmp_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
  try {
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tempPath, filePath);
  } catch (err) {
    console.error(`Erro ao salvar coleção ${collectionName}:`, err);
    if (fs.existsSync(tempPath)) {
      try { fs.unlinkSync(tempPath); } catch (e) {}
    }
    throw err;
  }
}

/**
 * Find items matching predicate.
 */
function findItems(collectionName, filterFn) {
  const items = readCollection(collectionName);
  return items.filter(filterFn);
}

/**
 * Find one item matching predicate.
 */
function findOne(collectionName, filterFn) {
  const items = readCollection(collectionName);
  return items.find(filterFn) || null;
}

/**
 * Insert or update an item in collection.
 */
function saveItem(collectionName, item) {
  const items = readCollection(collectionName);
  const index = items.findIndex(i => i.id === item.id);
  if (index >= 0) {
    items[index] = { ...items[index], ...item, updatedAt: new Date().toISOString() };
  } else {
    items.push({ ...item, createdAt: item.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() });
  }
  writeCollection(collectionName, items);
  return item;
}

/**
 * Delete an item from collection.
 */
function deleteItem(collectionName, id, userId) {
  const items = readCollection(collectionName);
  const filtered = items.filter(i => !(i.id === id && i.userId === userId));
  writeCollection(collectionName, filtered);
  return items.length !== filtered.length;
}

/**
 * Revoked Tokens Management (for stateless JWT logout)
 */
function isTokenRevoked(jti) {
  if (!jti) return false;
  const revoked = readCollection('revoked_tokens');
  const now = Math.floor(Date.now() / 1000);

  // Clean up expired tokens on check
  const activeRevoked = revoked.filter(r => r.exp > now);
  if (activeRevoked.length !== revoked.length) {
    writeCollection('revoked_tokens', activeRevoked);
  }

  return activeRevoked.some(r => r.jti === jti);
}

function revokeToken(jti, exp) {
  if (!jti) return;
  const revoked = readCollection('revoked_tokens');
  if (!revoked.some(r => r.jti === jti)) {
    revoked.push({
      jti,
      exp: exp || Math.floor(Date.now() / 1000) + 7200,
      revokedAt: new Date().toISOString()
    });
    writeCollection('revoked_tokens', revoked);
  }
}

module.exports = {
  readCollection,
  writeCollection,
  findItems,
  findOne,
  saveItem,
  deleteItem,
  isTokenRevoked,
  revokeToken
};
