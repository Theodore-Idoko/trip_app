

const DB_NAME = "FileCache";
const DB_VERSION = 2;          // bump version to create new stores
const STORE_SINGLE = "FilesSingle";
const STORE_EVENT  = "FilesEvent";
// (legacy) const STORE_LEGACY = "Files";

function getStoreName(scope = "single") {
  return scope === "event" ? STORE_EVENT : STORE_SINGLE;
}

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      // Create new stores if missing (no keyPath; we use file.name as the key)
      if (!db.objectStoreNames.contains(STORE_SINGLE)) {
        db.createObjectStore(STORE_SINGLE);
      }
      if (!db.objectStoreNames.contains(STORE_EVENT)) {
        db.createObjectStore(STORE_EVENT);
      }

      // Optional: remove legacy single-store if present
      if (db.objectStoreNames.contains("Files")) {
        db.deleteObjectStore("Files"); // clears old cache (they were temporary anyway)
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject("DB Fehler");
  });
}

// Save file to a scoped store
export async function saveFileToIndexedDB(file, scope = "single") {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(getStoreName(scope), "readwrite");
    const store = tx.objectStore(getStoreName(scope));

    // Datei + Metadaten speichern
    const record = {
      blob: file,                     // eigentlicher Inhalt
      name: file.name,
      type: file.type,
      lastModified: file.lastModified,
    };

    const key = file.name; // (optional robuster: `${file.name}__${file.lastModified}`)
    const req = store.put(record, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject("Fehler beim Speichern der Datei");
  });
}


// Get all cached files for a scope
const inferMimeByExt = (name = "") => {
  const n = name.toLowerCase();
  if (n.endsWith(".pdf")) return "application/pdf";
  if (n.endsWith(".png")) return "image/png";
  if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
  return "application/octet-stream";
};

export async function getAllCachedFiles(scope = "single") {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(getStoreName(scope), "readonly");
    const store = tx.objectStore(getStoreName(scope));

    const out = [];
    const req = store.openCursor(); // damit bekommen wir key + value

    req.onsuccess = (e) => {
      const cursor = e.target.result;
      if (!cursor) return resolve(out);

      const key = cursor.key;     // z. B. Dateiname
      const val = cursor.value;   // {blob,name,type,lastModified} ODER alter Blob/File

      let file;
      if (val instanceof File) {
        file = val;
      } else if (val && val.blob) {
        const name = val.name || key || "cached";
        const type = val.type || inferMimeByExt(name); // ← wichtig für PDFs
        const lastModified = val.lastModified || Date.now();
        file = new File([val.blob], name, { type, lastModified });
      } else {
        const name = key || "cached";
        const type = (val && val.type) || inferMimeByExt(name);
        const blob = val instanceof Blob ? val : new Blob([val], { type });
        file = new File([blob], name, { type, lastModified: Date.now() });
      }

      // Vorschau-URL erzeugen (nur zur Laufzeit)
      file.preview = URL.createObjectURL(file);

      out.push(file);
      cursor.continue();
    };

    req.onerror = () => reject("Fehler beim Laden aus IndexedDB");
  });
}



// Delete file by name for a scope
export async function deleteCachedFile(fileName, scope = "single") {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(getStoreName(scope), "readwrite");
    const store = tx.objectStore(getStoreName(scope));

    const req = store.delete(fileName);
    req.onsuccess = () => {
      console.log(`[IndexedDB] 🗑️ File deleted (${scope}):`, fileName);
      resolve();
    };
    req.onerror = () => reject("Fehler beim Löschen");
  });
}

// Clear cache for a scope; if no scope is passed, clear both
export async function clearCachedFiles(scope) {
  const db = await openDB();

  const clearStore = (storeName) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, "readwrite");
        const store = tx.objectStore(storeName);
        const req = store.clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject("Fehler beim Leeren des Caches");
      });

  if (!scope) {
    await clearStore(STORE_SINGLE);
    await clearStore(STORE_EVENT);
    return;
  }
  await clearStore(getStoreName(scope));
}