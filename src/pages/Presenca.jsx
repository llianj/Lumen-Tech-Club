import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { buscarForm, responder } from '../services/formsService.js'

const dataBR = (d) => d?.split('-').reverse().join('/')
const EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

const Pagina = ({ children }) => (
  <div style={{ maxWidth: 640, margin: '0 auto', padding: '2rem 1rem 4rem' }}>{children}</div>
)
const titulo = { fontSize: 'clamp(1.5rem, 5vw, 2.1rem)', lineHeight: 1.15, marginTop: 0 }

export default function Presenca() {
  const { id } = useParams()
  const [f, setF] = useState(undefined) 
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [resp, setResp] = useState({})
  const [estado, setEstado] = useState({ s: 'idle' })

  useEffect(() => { buscarForm(id).then(setF).catch(() => setF(null)) }, [id])

  async function enviar(e) {
    e.preventDefault()
    const emailLimpo = email.trim().toLowerCase()
    if (!nome.trim()) return setEstado({ s: 'erro', m: 'Informe seu nome completo.' })
    if (!EMAIL_OK.test(emailLimpo)) {
      return setEstado({ s: 'erro', m: 'Informe o e-mail completo, por exemplo: nome@gmail.com.' })
    }
    setEstado({ s: 'enviando' })
    try {
      await responder(id, { nome, email: emailLimpo, respostas: resp })
      setEstado({ s: 'ok' })
    } catch (err) {
      setEstado({
        s: 'erro',
        m: err.code === 'permission-denied'
          ? 'Não foi possível registrar. Sua presença já pode ter sido registrada com este e-mail, ou o formulário foi encerrado.'
          : 'Erro ao enviar. Tente novamente.',
      })
    }
  }

  if (f === undefined) return <Pagina><section className="card"><p>Carregando...</p></section></Pagina>
  if (!f) return <Pagina><section className="card"><p>Formulário não encontrado.</p></section></Pagina>
  if (estado.s === 'ok') {
    return <Pagina><section className="card"><h2 style={titulo}>Presença registrada!</h2><p>{f.mensagemConfirmacao ?? 'Obrigado por participar.'}</p></section></Pagina>
  }
  if (f.status !== 'aberto') {
    return <Pagina><section className="card"><h2 style={titulo}>{f.titulo} - {dataBR(f.data)}</h2><p>Este formulário está encerrado.</p></section></Pagina>
  }

  return (
    <Pagina>
      <form className="card form" onSubmit={enviar} noValidate>
        <h2 style={titulo}>{f.titulo} - {dataBR(f.data)}</h2>
        {f.leitura && <p><strong>Leitura da vez:</strong> {f.leitura}</p>}
        {f.aviso && <p>⚠️ {f.aviso}</p>}

        <label>Nome completo *
          <input required autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <label>E-mail *
          <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>

        {(f.campos || []).map((c) => (
          <label key={c.id}>{c.rotulo}{c.obrigatorio && ' *'}
            {c.tipo === 'textarea'
              ? <textarea rows="4" required={c.obrigatorio} value={resp[c.id] ?? ''} onChange={(e) => setResp({ ...resp, [c.id]: e.target.value })} />
              : <input required={c.obrigatorio} value={resp[c.id] ?? ''} onChange={(e) => setResp({ ...resp, [c.id]: e.target.value })} />}
          </label>
        ))}

        {estado.s === 'erro' && <p className="msg err">{estado.m}</p>}
        <button className="btn btn-purple" disabled={estado.s === 'enviando'}>
          {estado.s === 'enviando' ? 'Enviando...' : 'Registrar presença'}
        </button>
      </form>
    </Pagina>
  )
}