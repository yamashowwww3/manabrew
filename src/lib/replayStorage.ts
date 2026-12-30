/** Finished games kept on this device, so a replay survives a reload between games. */
export interface StoredReplayGame {
  gameId: string;
  matchId?: string;
  gameNumber: number;
  savedAt: number;
  payload: string;
}

const DATABASE = "manabrew-replays";
const STORE = "games";
const KEPT_GAMES = 30;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "gameId" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export function storedReplayGames(): Promise<StoredReplayGame[]> {
  return run("readonly", (store) => store.getAll() as IDBRequest<StoredReplayGame[]>);
}

export async function storeReplayGame(game: StoredReplayGame): Promise<void> {
  await run("readwrite", (store) => store.put(game));
  const games = (await storedReplayGames()).sort((a, b) => b.savedAt - a.savedAt);
  for (const old of games.slice(KEPT_GAMES)) {
    await run("readwrite", (store) => store.delete(old.gameId));
  }
}
