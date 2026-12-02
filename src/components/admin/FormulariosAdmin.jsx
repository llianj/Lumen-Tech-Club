import { useEffect, useMemo, useState } from 'react'
import {
  criarForm, definirStatus, editarForm, excluirForm, excluirResposta,
  listarForms, listarRespostas,
} from '../../services/formsService.js'

const dataBR = (d) => d?.split('-').reverse().join('/')
const hoje = () => new Date().toISOString().slice(0, 10)
const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
function AdminIcon({ name, className = '' }) {
  let desenho
  switch (name) {
    case 'search':
      desenho = <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>
      break
    case 'calendar-start':
      desenho = <><rect x="3.5" y="5" width="17" height="16" rx="2" /><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17M8 14h8M8 17h4" /><path d="m8 12.5-1.5 1.5L8 15.5" /></>
      break
    case 'calendar-end':
      desenho = <><rect x="3.5" y="5" width="17" height="16" rx="2" /><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17M8 14h8M12 17h4" /><path d="m16 12.5 1.5 1.5-1.5 1.5" /></>
      break
    case 'lock':
      desenho = <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></>
      break
    case 'open':
      desenho = <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16.5 9" /></>
      break
    default:
      desenho = <><circle cx="12" cy="12" r="9" /><path d="M9 9l6 6M15 9l-6 6" /></>
  }
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{desenho}</svg>
}

function StatusBadge({ status }) {
  const aberto = status === 'aberto'
  return (
    <span className={`form-status ${aberto ? 'form-status--open' : 'form-status--closed'}`}>
      <AdminIcon name={aberto ? 'open' : 'closed'} className="form-status__icon" />
      {aberto ? 'Aberto' : 'Fechado'}
    </span>
  )
}

const novoForm = () => ({
  titulo: 'Lista de Presença', data: hoje(), leitura: '',
  aviso: 'Que bom ter você aqui! Este formulário serve para registrar a sua participação no encontro de hoje e confirmar que você acompanhou a leitura inicial da obra.',
  mensagemConfirmacao: 'Obrigado por participar.',
  campos: [{ id: 'comentario', rotulo: 'Dúvidas, sugestões ou comentários?', tipo: 'textarea', obrigatorio: false }],
})
const link = (id) => `${window.location.origin}/presenca/${id}`

function baixarCSV(form, respostas) {
  const cols = form.campos || []
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const linhas = [
    ['Nome', 'E-mail', 'Data/hora', ...cols.map((c) => c.rotulo)],
    ...respostas.map((r) => [r.nome, r.email, new Date(r.criadoEm).toLocaleString('pt-BR'), ...cols.map((c) => r.respostas?.[c.id])]),
  ].map((l) => l.map(esc).join(';')).join('\r\n')
  const blob = new Blob(['\uFEFF' + linhas], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `presenca-${form.data}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

export default function FormulariosAdmin() {
  const [forms, setForms] = useState([])
  const [edit, setEdit] = useState(null)
  const [ver, setVer] = useState(null)
  const [msg, setMsg] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [busca, setBusca] = useState('')
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')

  async function carregar() {
    setCarregando(true)
    try { setForms(await listarForms()) } catch (e) { setMsg({ t: 'err', m: e.message }) }
    setCarregando(false)
  }
  useEffect(() => { carregar() }, [])

  const filtrados = useMemo(() => {
    const q = semAcento(busca.trim())
    return forms.filter((f) => {
      if (q && !semAcento(`${f.titulo} ${f.leitura} ${dataBR(f.data)}`).includes(q)) return false
      if (de && f.data < de) return false
      if (ate && f.data > ate) return false
      return true
    })
  }, [forms, busca, de, ate])
  const temFiltro = Boolean(busca || de || ate)
  const limparFiltros = () => { setBusca(''); setDe(''); setAte('') }

  const ok = (m) => setMsg({ t: 'ok', m })
  const err = (e) => setMsg({ t: 'err', m: e.code === 'permission-denied' ? 'Sem permissão (confira as regras do Firestore).' : e.message })

  async function salvar(e) {
    e.preventDefault()
    if (!edit.titulo.trim() || !edit.data) return setMsg({ t: 'err', m: 'Preencha título e data.' })
    if (edit.campos.some((c) => !c.rotulo.trim())) return setMsg({ t: 'err', m: 'Há pergunta sem texto. Preencha ou remova.' })
    try {
      const { id, ...dados } = edit
      if (id) await editarForm(id, dados)
      else {
        const novoId = await criarForm(dados)
        await navigator.clipboard?.writeText(link(novoId)).catch(() => {})
      }
      setEdit(null); ok(id ? 'Salvo!' : 'Criado! Link copiado para a área de transferência.')
      carregar()
    } catch (x) { err(x) }
  }

  async function alternar(f) {
    try { await definirStatus(f.id, f.status === 'aberto' ? 'fechado' : 'aberto'); carregar() } catch (x) { err(x) }
  }
  async function copiar(f) {
    await navigator.clipboard.writeText(link(f.id)); ok('Link copiado!')
  }
  async function abrirRespostas(f) {
    try { setVer({ form: f, respostas: await listarRespostas(f.id) }) } catch (x) { err(x) }
  }
  async function apagar(f) {
    if (!window.confirm(`Excluir "${f.titulo} - ${dataBR(f.data)}" e todas as respostas?`)) return
    try { await excluirForm(f.id); ok('Excluído.'); carregar() } catch (x) { err(x) }
  }
  async function apagarResposta(r) {
    if (!window.confirm(`Remover a presença de ${r.nome}?`)) return
    try {
      await excluirResposta(ver.form.id, r.id)
      setVer({ ...ver, respostas: ver.respostas.filter((x) => x.id !== r.id) })
    } catch (x) { err(x) }
  }

  const setCampo = (i, k, v) => setEdit({ ...edit, campos: edit.campos.map((c, j) => (j === i ? { ...c, [k]: v } : c)) })
  const addCampo = () => setEdit({ ...edit, campos: [...edit.campos, { id: 'q' + Date.now().toString(36), rotulo: '', tipo: 'texto', obrigatorio: false }] })
  const rmCampo = (i) => setEdit({ ...edit, campos: edit.campos.filter((_, j) => j !== i) })

  
  if (ver) {
    const { form, respostas } = ver
    return (
      <section>
        <div className="admin-head">
          <h2>{form.titulo} - {dataBR(form.data)}</h2>
          <button className="btn" onClick={() => setVer(null)}>← Voltar</button>
        </div>
        {msg && <p className={`msg ${msg.t}`}>{msg.m}</p>}
        <p><strong>{respostas.length}</strong> presença(s) registrada(s) · <StatusBadge status={form.status} /></p>
        <div className="admin-actions">
          <button className="btn btn-green" disabled={!respostas.length} onClick={() => baixarCSV(form, respostas)}>Baixar CSV</button>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="card" style={{ width: '100%' }}>
            <thead><tr><th>#</th><th>Nome</th><th>E-mail</th><th>Hora</th>{(form.campos || []).map((c) => <th key={c.id}>{c.rotulo}</th>)}<th /></tr></thead>
            <tbody>
              {respostas.map((r, i) => (
                <tr key={r.id}>
                  <td>{i + 1}</td><td>{r.nome}</td><td>{r.email}</td>
                  <td>{new Date(r.criadoEm).toLocaleString('pt-BR')}</td>
                  {(form.campos || []).map((c) => <td key={c.id}>{r.respostas?.[c.id]}</td>)}
                  <td><button className="btn btn-sm btn-danger" onClick={() => apagarResposta(r)}>Remover</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    )
  }

  
  if (edit) {
    return (
      <section>
        <div className="admin-head"><h2>{edit.id ? 'Editar formulário' : 'Novo formulário'}</h2></div>
        {msg && <p className={`msg ${msg.t}`}>{msg.m}</p>}
        <form className="card form admin-form" onSubmit={salvar}>
          <label>Título *<input value={edit.titulo} onChange={(e) => setEdit({ ...edit, titulo: e.target.value })} /></label>
          <label>Data do encontro *<input type="date" value={edit.data} onChange={(e) => setEdit({ ...edit, data: e.target.value })} /></label>
          <label>Leitura da vez<input value={edit.leitura} onChange={(e) => setEdit({ ...edit, leitura: e.target.value })} /></label>
          <label>Aviso<textarea rows="3" value={edit.aviso} onChange={(e) => setEdit({ ...edit, aviso: e.target.value })} /></label>
          <label>Mensagem de confirmação<textarea rows="3" value={edit.mensagemConfirmacao ?? 'Obrigado por participar.'} onChange={(e) => setEdit({ ...edit, mensagemConfirmacao: e.target.value })} /></label>

          <p className="mono admin-fixed-fields-note"><AdminIcon name="lock" />Campos fixos</p>
          <div className="card" style={{ opacity: 0.75 }}>
            <label>Nome completo *
              <input disabled placeholder="Resposta do participante" />
            </label>
            <label>E-mail *
              <input disabled placeholder="Resposta do participante" />
            </label>
          </div>

          <p className="mono">Perguntas extras</p>
          {edit.campos.length === 0 && <p>Nenhuma pergunta extra.</p>}
          {edit.campos.map((c, i) => (
            <div key={c.id} className="card">
              <label>Pergunta<input value={c.rotulo} onChange={(e) => setCampo(i, 'rotulo', e.target.value)} /></label>
              <label>Tipo
                <select value={c.tipo} onChange={(e) => setCampo(i, 'tipo', e.target.value)}>
                  <option value="texto">Resposta curta</option>
                  <option value="textarea">Resposta longa</option>
                </select>
              </label>
              <label className="admin-required-toggle">
                <input type="checkbox" checked={c.obrigatorio} onChange={(e) => setCampo(i, 'obrigatorio', e.target.checked)} />
                <span>Pergunta obrigatória</span>
              </label>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => rmCampo(i)}>Remover pergunta</button>
            </div>
          ))}
          <button type="button" className="btn" onClick={addCampo}>+ Adicionar pergunta</button>

          <div className="admin-actions">
            <button className="btn btn-purple">Salvar</button>
            <button type="button" className="btn" onClick={() => setEdit(null)}>Cancelar</button>
          </div>
        </form>
      </section>
    )
  }

  
  return (
    <section>
      <div className="admin-head">
        <h2>Formulários de presença</h2>
        <button className="btn btn-green" onClick={() => { setMsg(null); setEdit(novoForm()) }}>+ Novo formulário</button>
      </div>
      {msg && <p className={`msg ${msg.t}`}>{msg.m}</p>}

      {forms.length > 0 && (
        <div className="card admin-form-filters">
          <label className="admin-filter-field" style={{ flex: '2 1 220px' }}>Buscar por nome
            <span className="admin-filter-control">
              <AdminIcon name="search" className="admin-filter-icon" />
              <input type="search" placeholder="Título, leitura ou data" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </span>
          </label>
          <label className="admin-filter-field" style={{ flex: '1 1 150px' }}>Data de
            <span className="admin-filter-control">
              <AdminIcon name="calendar-start" className="admin-filter-icon" />
              <input type="date" value={de} max={ate || undefined} onChange={(e) => setDe(e.target.value)} />
            </span>
          </label>
          <label className="admin-filter-field" style={{ flex: '1 1 150px' }}>Data até
            <span className="admin-filter-control">
              <AdminIcon name="calendar-end" className="admin-filter-icon" />
              <input type="date" value={ate} min={de || undefined} onChange={(e) => setAte(e.target.value)} />
            </span>
          </label>
          {temFiltro && <button type="button" className="btn btn-sm admin-filter-clear" onClick={limparFiltros}>Limpar filtros</button>}
        </div>
      )}
      {temFiltro && <p className="mono admin-form-filter-count">{filtrados.length} de {forms.length} formulário(s)</p>}

      {carregando ? <p>Carregando...</p> : forms.length === 0 ? <div className="card"><p>Nenhum formulário criado ainda.</p></div> : filtrados.length === 0 ? (
        <div className="card"><p>Nenhum formulário encontrado com esses filtros.</p><button className="btn btn-sm" onClick={limparFiltros}>Limpar filtros</button></div>
      ) : (
        <ul className="admin-list">
          {filtrados.map((f) => (
            <li key={f.id} className="card admin-item">
              <div className="admin-info admin-form-info">
                <strong>{f.titulo} - {dataBR(f.data)}</strong>
                {f.leitura && <span>{f.leitura}</span>}
                <StatusBadge status={f.status} />
              </div>
              <div className="admin-actions">
                <button className="btn btn-sm" onClick={() => copiar(f)}>Copiar link</button>
                <button className="btn btn-sm" onClick={() => abrirRespostas(f)}>Respostas</button>
                <button className="btn btn-sm" onClick={() => alternar(f)}>{f.status === 'aberto' ? 'Fechar' : 'Reabrir'}</button>
                <button className="btn btn-sm" onClick={() => { setMsg(null); setEdit(f) }}>Editar</button>
                <button className="btn btn-sm btn-danger" onClick={() => apagar(f)}>Excluir</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}