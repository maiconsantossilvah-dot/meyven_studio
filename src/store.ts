import { emptyData, makeSamples, type Records, type StudioData, type SyncState } from './model'

export type CollectionName = keyof Records
export type Listener = (data: StudioData, state: SyncState, error?: string) => void
export interface Repository {
  listen(callback: Listener): () => void
  add<K extends CollectionName>(collection: K, record: Records[K]): Promise<void>
  patch<K extends CollectionName>(collection: K, id: string, values: Partial<Records[K]>): Promise<void>
  remove(collection: CollectionName, id: string): Promise<void>
  seed(): Promise<void>
}
type Meta = { seeded?: boolean; initialized?: boolean }
const collections = ['videos', 'events', 'notes'] as const
const storeNames = [...collections, 'meta']
const wait = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})
const done = (transaction: IDBTransaction) => new Promise<void>((resolve, reject) => {
  transaction.oncomplete = () => resolve()
  transaction.onabort = transaction.onerror = () => reject(transaction.error)
})

export function localRepository(): Repository {
  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('meyven-studio-demo-v1', 1)
    request.onupgradeneeded = () => {
      collections.forEach((name) => request.result.createObjectStore(name, { keyPath: 'id' }))
      request.result.createObjectStore('meta')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('O armazenamento está ocupado em outra aba.'))
  })
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('meyven-demo-updates') : null
  const listeners = new Set<Listener>()
  let readVersion = 0
  const publish = async () => {
    const version = ++readVersion
    try {
      const db = await opening
      const tx = db.transaction(storeNames)
      const [videos, events, notes, meta] = await Promise.all([
        wait<Records['videos'][] >(tx.objectStore('videos').getAll()),
        wait<Records['events'][] >(tx.objectStore('events').getAll()),
        wait<Records['notes'][] >(tx.objectStore('notes').getAll()),
        wait<Meta | undefined>(tx.objectStore('meta').get('settings')),
      ])
      if (version === readVersion) listeners.forEach((listener) => listener({ videos, events, notes, seeded: !!meta?.seeded }, 'ready'))
    } catch { if (version === readVersion) listeners.forEach((listener) => listener(emptyData, 'error', 'O armazenamento local está indisponível.')) }
  }
  channel?.addEventListener('message', () => { void publish() })

  async function initialize() {
    const db = await opening
    const tx = db.transaction(['meta', 'videos'], 'readwrite')
    const completion = done(tx)
    const meta = tx.objectStore('meta')
    const request = meta.get('settings')
    request.onsuccess = () => {
      if ((request.result as Meta | undefined)?.initialized) return
      makeSamples(true).forEach((sample) => tx.objectStore('videos').add(sample))
      meta.put({ seeded: true, initialized: true }, 'settings')
    }
    await completion
  }
  const initialized = initialize()
  void initialized.catch(() => undefined)

  async function write(name: CollectionName, action: (store: IDBObjectStore) => void) {
    await initialized
    const db = await opening
    const tx = db.transaction(name, 'readwrite')
    const completion = done(tx)
    action(tx.objectStore(name))
    await completion
    channel?.postMessage('update')
    await publish()
  }
  return {
    listen(callback) {
      listeners.add(callback)
      void initialized.then(publish).catch(() => callback(emptyData, 'error', 'Seu navegador não liberou o armazenamento local.'))
      return () => { listeners.delete(callback) }
    },
    add: (name, record) => write(name, (store) => { store.add(record) }),
    remove: (name, id) => write(name, (store) => { store.delete(id) }),
    patch: (name, id, values) => write(name, (store) => {
      const request = store.get(id)
      request.onsuccess = () => {
        if (!request.result) { store.transaction.abort(); return }
        store.put({ ...request.result, ...values, id })
      }
    }),
    async seed() { await initialized },
  }
}
