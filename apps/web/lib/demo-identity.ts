import {
  createSignerFromKeyPair,
  generateKeyPairSigner,
  type KeyPairSigner,
} from "@solana/kit";

const DATABASE = "veil-demo-v1";
const STORE = "identity";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE))
        database.createObjectStore(STORE);
      if (!database.objectStoreNames.contains("tickets"))
        database.createObjectStore("tickets");
    };
    request.onerror = () => {
      reject(request.error ?? new Error("Could not open the demo database."));
    };
    request.onsuccess = () => {
      resolve(request.result);
    };
  });
}

function readKeyPair(
  database: IDBDatabase,
): Promise<CryptoKeyPair | undefined> {
  return new Promise((resolve, reject) => {
    const request = database
      .transaction(STORE, "readonly")
      .objectStore(STORE)
      .get("primary");
    request.onerror = () => {
      reject(request.error ?? new Error("Could not read the demo identity."));
    };
    request.onsuccess = () => {
      resolve(request.result as CryptoKeyPair | undefined);
    };
  });
}

function writeKeyPair(
  database: IDBDatabase,
  keyPair: CryptoKeyPair,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).put(keyPair, "primary");
    transaction.onerror = () => {
      reject(
        transaction.error ?? new Error("Could not store the demo identity."),
      );
    };
    transaction.oncomplete = () => {
      resolve();
    };
  });
}

export async function getOrCreateDemoIdentity(): Promise<KeyPairSigner> {
  const database = await openDatabase();
  try {
    const stored = await readKeyPair(database);
    if (stored !== undefined) return await createSignerFromKeyPair(stored);
    const signer = await generateKeyPairSigner(false);
    await writeKeyPair(database, signer.keyPair);
    return signer;
  } finally {
    database.close();
  }
}
