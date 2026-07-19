import type { TicketJson } from "@veil/client";

const DATABASE = "veil-demo-v1";
const STORE = "tickets";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains("identity"))
        database.createObjectStore("identity");
      if (!database.objectStoreNames.contains(STORE))
        database.createObjectStore(STORE);
    };
    request.onerror = () => {
      reject(request.error ?? new Error("Could not open the ticket database."));
    };
    request.onsuccess = () => {
      resolve(request.result);
    };
  });
}

export async function saveTicket(ticket: TicketJson): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, "readwrite");
      transaction
        .objectStore(STORE)
        .put(ticket, `${ticket.market}:${ticket.commitment}`);
      transaction.onerror = () => {
        reject(transaction.error ?? new Error("Could not store the ticket."));
      };
      transaction.oncomplete = () => {
        resolve();
      };
    });
  } finally {
    database.close();
  }
}

export function downloadTicket(ticket: TicketJson): void {
  const blob = new Blob([`${JSON.stringify(ticket, null, 2)}\n`], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `veil-ticket-${ticket.commitment.slice(0, 12)}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}
