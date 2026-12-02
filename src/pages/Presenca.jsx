import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { buscarForm, responder } from '../services/formsService.js'

const dataBR = (d) => d?.split('-').reverse().join('/')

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
    setEstado({ s: 'enviando' })
    try {
      await responder(id, { nome, email, respostas: resp })
      setEstado({ s: 'ok' })
    } catch (err) {
      setEstado({
        s: 'erro',
        m: err.code === 'permission-denied'
          ? 'Não foi possível registrar: sua presença já foi registrada com este e-mail ou o formulário foi encerrado.'
          : 'Erro ao enviar. Tente novamente.',
      })
    }
  }

  if (f === undefined) return <section className="card"><p>Carregando...</p></section>
  if (!f) return <section className="card"><p>Formulário não encontrado.</p></section>
  if (estado.s === 'ok') return <section className="card"><h2>Presença registrada! ✅</h2><p>Obrigado por participar.</p></section>
  if (f.status !== 'aberto') return <section className="card"><h2>{f.titulo}</h2><p>Este formulário está encerrado.</p></section>

  return (
    <section>
      <form className="card form" onSubmit={enviar}>
        <h2>{f.titulo} - {dataBR(f.data)}</h2>
        {f.leitura && <p><strong>Leitura da vez:</strong> {f.leitura}</p>}
        {f.aviso && <p>⚠️ {f.aviso}</p>}

        <label>Nome completo *
          <input required value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <label>E-mail *
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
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
    </section>
  )
}