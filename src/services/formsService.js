import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, orderBy, query, setDoc, updateDoc } from 'firebase/firestore/lite'
import { db } from '../lib/firebase.js'

const mapear = (s) => ({ id: s.id, ...s.data() })

export async function listarForms() {
  const s = await getDocs(query(collection(db, 'forms'), orderBy('data', 'desc')))
  return s.docs.map(mapear)
}
export async function buscarForm(id) {
  const s = await getDoc(doc(db, 'forms', id))
  return s.exists() ? mapear(s) : null
}
export async function criarForm(dados) {
  const ref = await addDoc(collection(db, 'forms'), { ...dados, status: 'aberto', criadoEm: Date.now() })
  return ref.id
}
export const editarForm = (id, dados) => updateDoc(doc(db, 'forms', id), dados)
export const definirStatus = (id, status) => updateDoc(doc(db, 'forms', id), { status })
export const excluirForm = async (id) => {
  const r = await getDocs(collection(db, 'forms', id, 'responses'))
  await Promise.all(r.docs.map((d) => deleteDoc(d.ref)))   // subcoleção não é apagada junto
  await deleteDoc(doc(db, 'forms', id))
}

export async function listarRespostas(id) {
  const s = await getDocs(query(collection(db, 'forms', id, 'responses'), orderBy('criadoEm', 'asc')))
  return s.docs.map(mapear)
}
export const excluirResposta = (id, email) => deleteDoc(doc(db, 'forms', id, 'responses', email))

export async function responder(formId, { nome, email, respostas }) {
  const e = email.trim().toLowerCase()
  await setDoc(doc(db, 'forms', formId, 'responses', e), {
    nome: nome.trim(), email: e, respostas, criadoEm: Date.now(),
  })
}