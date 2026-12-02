import { createContext, useContext, useEffect, useState } from 'react'
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth'
import { app } from '../lib/firebase.js'

const auth = app ? getAuth(app) : null
const AuthContext = createContext(null)
const CHAVE_ULTIMA_ATIVIDADE = 'lumen-admin-last-activity'
const LIMITE_INATIVIDADE = 30 * 60 * 1000

function lerUltimaAtividade(user) {
  const salva = Number(localStorage.getItem(CHAVE_ULTIMA_ATIVIDADE))
  if (Number.isFinite(salva) && salva > 0) return salva

  const ultimoLogin = Date.parse(user.metadata?.lastSignInTime ?? '')
  if (!Number.isFinite(ultimoLogin)) return 0

  const atividade = Math.min(ultimoLogin, Date.now())
  localStorage.setItem(CHAVE_ULTIMA_ATIVIDADE, String(atividade))
  return atividade
}

async function encerrarSessao() {
  localStorage.removeItem(CHAVE_ULTIMA_ATIVIDADE)
  await signOut(auth)
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => onAuthStateChanged(auth, (u) => {
    if (u && Date.now() - lerUltimaAtividade(u) >= LIMITE_INATIVIDADE) {
      setUser(null)
      setCarregando(false)
      encerrarSessao().catch((error) => console.error('Não foi possível encerrar a sessão expirada.', error))
      return
    }
    setUser(u)
    setCarregando(false)
  }), [])

  useEffect(() => {
    if (!user) return undefined

    const eventos = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll']
    let timer
    let ultimaGravacao = 0
    let encerrando = false

    const expirar = () => {
      if (encerrando) return
      encerrando = true
      encerrarSessao().catch((error) => console.error('Não foi possível encerrar a sessão inativa.', error))
    }

    const agendarVerificacao = () => {
      clearTimeout(timer)
      const ultima = lerUltimaAtividade(user)
      const restante = LIMITE_INATIVIDADE - (Date.now() - ultima)
      if (restante <= 0) {
        expirar()
        return
      }
      timer = setTimeout(agendarVerificacao, restante)
    }

    const registrarAtividade = () => {
      const ultima = lerUltimaAtividade(user)
      if (Date.now() - ultima >= LIMITE_INATIVIDADE) {
        expirar()
        return
      }

      const agora = Date.now()
      if (agora - ultimaGravacao >= 1000) {
        localStorage.setItem(CHAVE_ULTIMA_ATIVIDADE, String(agora))
        ultimaGravacao = agora
      }
      agendarVerificacao()
    }

    const verificarAoRetornar = () => agendarVerificacao()
    const sincronizarOutraAba = (event) => {
      if (event.key === CHAVE_ULTIMA_ATIVIDADE) agendarVerificacao()
    }

    eventos.forEach((evento) => window.addEventListener(evento, registrarAtividade, { passive: true }))
    window.addEventListener('focus', verificarAoRetornar)
    window.addEventListener('storage', sincronizarOutraAba)
    document.addEventListener('visibilitychange', verificarAoRetornar)
    agendarVerificacao()

    return () => {
      clearTimeout(timer)
      eventos.forEach((evento) => window.removeEventListener(evento, registrarAtividade))
      window.removeEventListener('focus', verificarAoRetornar)
      window.removeEventListener('storage', sincronizarOutraAba)
      document.removeEventListener('visibilitychange', verificarAoRetornar)
    }
  }, [user])

  async function entrar(email, senha) {
    localStorage.setItem(CHAVE_ULTIMA_ATIVIDADE, String(Date.now()))
    try {
      return await signInWithEmailAndPassword(auth, email, senha)
    } catch (error) {
      localStorage.removeItem(CHAVE_ULTIMA_ATIVIDADE)
      throw error
    }
  }

  const valor = {
    user,
    carregando,
    entrar,
    sair: encerrarSessao,
    recuperarSenha: (email) => sendPasswordResetEmail(auth, email),
  }
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
