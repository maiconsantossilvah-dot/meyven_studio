import { after, before, test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore'

let environment
const published = {
  id: 'video', title: 'Uma ideia', game: null, cover: '', concept: '', notes: '', references: '',
  priority: 'media', stage: 'ideias', date: '', start: '', review: '', script: '',
  thumbnail: '', description: '', youtube: '', tasks: [], createdAt: 1000,
}
const event = { id: 'event', title: 'Roteiro', kind: 'roteiro', date: '2026-12-02', time: '15:00', videoId: 'video', notes: '' }
const note = { id: 'note', title: 'Anotação', content: 'Privado', updatedAt: 1000 }

before(async () => {
  environment = await initializeTestEnvironment({ projectId: 'demo-meyven-studio', firestore: { rules: await readFile('firestore.rules', 'utf8') } })
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'owners/owner'), { authorized: true })
  })
})
after(async () => { await environment?.cleanup() })

test('somente o proprietário autorizado lê, cria, edita e remove seus documentos', async () => {
  const db = environment.authenticatedContext('owner').firestore()
  const destination = doc(db, 'users/owner/videos/video')
  await assertSucceeds(getDoc(doc(db, 'owners/owner')))
  await assertSucceeds(setDoc(destination, published))
  await assertSucceeds(updateDoc(destination, { script: 'Texto privado', stage: 'producao' }))
  await assertSucceeds(getDocs(collection(db, 'users/owner/videos')))
  const editorEvent = doc(db, 'users/owner/events/event')
  const editorNote = doc(db, 'users/owner/notes/note')
  await assertSucceeds(setDoc(editorEvent, event))
  await assertSucceeds(setDoc(editorNote, note))
  await assertSucceeds(updateDoc(editorEvent, { date: '2026-12-10' }))
  await assertSucceeds(updateDoc(editorNote, { content: 'Novo conteúdo' }))
  await assertSucceeds(deleteDoc(destination))
  await assertSucceeds(deleteDoc(editorEvent))
  await assertSucceeds(deleteDoc(editorNote))
})

test('bloqueia invasão de UID, autoaprovação e sessões sem login', async () => {
  const other = environment.authenticatedContext('other').firestore()
  const unauthenticated = environment.unauthenticatedContext().firestore()
  const owner = environment.authenticatedContext('owner').firestore()
  await assertFails(getDoc(doc(other, 'owners/owner')))
  await assertFails(setDoc(doc(other, 'owners/other'), { authorized: true }))
  await assertFails(getDocs(collection(other, 'users/owner/videos')))
  await assertFails(setDoc(doc(other, 'users/other/videos/video'), published))
  await assertFails(setDoc(doc(unauthenticated, 'users/owner/videos/video'), published))
  await assertFails(setDoc(doc(owner, 'users/other/videos/video'), published))
})

test('valida o esquema e mantém o marcador de carga inicial', async () => {
  const db = environment.authenticatedContext('owner').firestore()
  await assertFails(setDoc(doc(db, 'users/owner/videos/video'), { ...published, id: 'wrong' }))
  await assertFails(setDoc(doc(db, 'users/owner/videos/video'), { ...published, stage: 'invalid' }))
  await assertFails(setDoc(doc(db, 'users/owner/events/event'), { ...event, time: '24:05' }))
  const metadata = doc(db, 'users/owner/meta/settings')
  await assertSucceeds(setDoc(metadata, { seeded: true }))
  await assertSucceeds(getDoc(metadata))
  await assertFails(updateDoc(metadata, { seeded: false }))
  await assertFails(deleteDoc(metadata))
})
