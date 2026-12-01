import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import {
  collection, deleteDoc, doc, initializeFirestore, memoryLocalCache, onSnapshot, persistentLocalCache,
  persistentMultipleTabManager, runTransaction, setDoc, updateDoc, type DocumentData,
} from 'firebase/firestore'
import { emptyData, makeSamples, type StudioData } from './model'
import type { CollectionName, Repository } from './store'

const env = import.meta.env
const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID, appId: env.VITE_FIREBASE_APP_ID,
})
const auth = getAuth(app)
const db = initializeFirestore(app, {
  localCache: typeof indexedDB === 'object' ? persistentLocalCache({ tabManager: persistentMultipleTabManager() }) : memoryLocalCache(),
})

export type CloudSession =
  | { state: 'signed-out' | 'checking' | 'denied' | 'error' }
  | { state: 'allowed'; name: string; email: string; photo: string; repo: Repository; token: () => Promise<string> }

export function watchSession(callback: (session: CloudSession) => void) {
  let stopOwner: (() => void) | undefined
  const stop = onAuthStateChanged(auth, (user) => {
    stopOwner?.()
    if (!user) { callback({ state: 'signed-out' }); return }
    callback({ state: 'checking' })
    const repo = cloudRepository(user.uid)
    const authorized: CloudSession = {
      state: 'allowed', name: user.displayName || 'Proprietário', email: user.email || '',
      photo: user.photoURL || '', repo, token: () => user.getIdToken(),
    }
    stopOwner = onSnapshot(doc(db, 'owners', user.uid), { includeMetadataChanges: true }, (snapshot) => {
      if (snapshot.exists()) callback(authorized)
      else if (!snapshot.metadata.fromCache) callback({ state: 'denied' })
    }, (error) => callback({ state: error.code === 'permission-denied' ? 'denied' : 'error' }))
  }, () => callback({ state: 'error' }))
  return () => { stop(); stopOwner?.() }
}

export async function login() {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  await signInWithPopup(auth, provider)
}
export const logout = () => signOut(auth)

function cloudRepository(uid: string): Repository {
  const userDoc = doc(db, 'users', uid)
  const group = (name: CollectionName) => collection(userDoc, name)
  const settings = doc(userDoc, 'meta', 'settings')
  return {
    listen(callback) {
      let data = { ...emptyData }
      let failed = false
      const metadata = new Map<string, { hasPendingWrites: boolean; fromCache: boolean }>()
      const changed = () => {
        if (failed) return
        const values = [...metadata.values()]
        const sync = values.some((item) => item.hasPendingWrites) ? 'pending' : values.some((item) => item.fromCache) ? 'cached' : 'ready'
        if (values.length === 4) callback(data, sync)
      }
      const error = () => { failed = true; callback(data, 'error', 'Não foi possível acessar os dados privados. Confira as regras e a conexão.') }
      const subscriptions = (['videos', 'events', 'notes'] as const).map((name) =>
        onSnapshot(group(name), { includeMetadataChanges: true }, (snapshot) => {
          data = { ...data, [name]: snapshot.docs.map((record) => ({ ...record.data(), id: record.id })) }
          metadata.set(name, snapshot.metadata)
          changed()
        }, error))
      subscriptions.push(onSnapshot(settings, { includeMetadataChanges: true }, (snapshot) => {
        data = { ...data, seeded: !!snapshot.data()?.seeded } satisfies StudioData
        metadata.set('meta', snapshot.metadata)
        changed()
      }, error))
      return () => subscriptions.forEach((unsubscribe) => unsubscribe())
    },
    add: (name, record) => setDoc(doc(group(name), record.id), record as DocumentData),
    patch: (name, id, values) => updateDoc(doc(group(name), id), values as DocumentData),
    remove: (name, id) => deleteDoc(doc(group(name), id)),
    async seed() {
      await runTransaction(db, async (transaction) => {
        const state = await transaction.get(settings)
        if (state.data()?.seeded) return
        makeSamples().forEach((sample) => transaction.set(doc(group('videos'), sample.id), sample))
        transaction.set(settings, { seeded: true })
      })
    },
  }
}
