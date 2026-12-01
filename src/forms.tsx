import { CheckCircle2, ExternalLink, Image, Plus, Search, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { createVideo, eventTypes, googleCalendarUrl, safeUrl, sampleGames, today, type EventType, type Game, type Priority, type Stage, type StudioEvent, type Video } from './model'
import { Button, Cover, Field, Icon, Modal, PrioritySelect, Select, Spinner, StageSelect } from './ui'

const workerUrl = import.meta.env.VITE_RAWG_WORKER_URL?.replace(/\/+$/, '')
const gameCache = new Map<string, { expires: number; games: Game[] }>()
type SearchState = { loading: boolean; games: Game[]; message?: string }

function useGames(query: string, selected: Game | null, token: (() => Promise<string>) | undefined): SearchState {
  const [result, setResult] = useState<SearchState>({ loading: false, games: [] })
  const term = query.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR')
  useEffect(() => {
    if (term.length < 2 || selected) { setResult({ loading: false, games: [] }); return }
    const controller = new AbortController()
    setResult({ loading: true, games: [] })
    const timer = window.setTimeout(async () => {
      if (!token || !workerUrl) {
        const games = sampleGames.filter((item) => item.name.toLocaleLowerCase('pt-BR').includes(term))
        setResult({ loading: false, games, message: games.length ? undefined : 'Nenhum exemplo encontrado. Você pode digitar o nome e adicionar uma capa.' })
        return
      }
      const cached = gameCache.get(term)
      if (cached && cached.expires > Date.now()) { setResult({ loading: false, games: cached.games }); return }
      try {
        const idToken = await token()
        if (controller.signal.aborted) return
        const response = await fetch(workerUrl + '/games?q=' + encodeURIComponent(query.trim()), {
          headers: { Authorization: 'Bearer ' + idToken }, signal: controller.signal,
        })
        if (!response.ok) throw new Error(response.status === 429 ? 'Limite de pesquisa atingido. Tente novamente em instantes.' : 'Não foi possível consultar o catálogo RAWG.')
        const payload = await response.json() as { games: Game[] }
        if (controller.signal.aborted) return
        if (gameCache.size >= 60) gameCache.delete(gameCache.keys().next().value!)
        gameCache.set(term, { expires: Date.now() + 10 * 60_000, games: payload.games })
        setResult({ loading: false, games: payload.games, message: !payload.games.length ? 'Nenhum jogo encontrado. Você pode continuar com o nome digitado.' : undefined })
      } catch (error) {
        if (!controller.signal.aborted) setResult({ loading: false, games: [], message: (error instanceof Error ? error.message : 'Pesquisa indisponível.') + ' O cadastro manual continua disponível.' })
      }
    }, 320)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query, selected, term, token])
  return result
}

export function IdeaForm({ stage, token, onClose, onSave }: { stage: Stage; token?: () => Promise<string>; onClose: () => void; onSave: (video: Video) => void }) {
  const [query, setQuery] = useState('')
  const [game, setGame] = useState<Game | null>(null)
  const [cover, setCover] = useState('')
  const [error, setError] = useState('')
  const result = useGames(query, game, token)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const get = (key: string) => String(fields.get(key) || '').trim()
    const title = get('title')
    const titleGame = query.trim()
    if (!title) { setError('Informe um título provisório.'); return }
    if (cover.trim() && !safeUrl(cover.trim())) { setError('Use um endereço HTTP ou HTTPS para a capa.'); return }
    onSave(createVideo({
      title, game: game || (titleGame ? { id: null, name: titleGame, image: '', year: '', source: 'Manual' } : null),
      stage: get('stage') as Stage, cover: cover.trim(), concept: get('concept'), notes: get('notes'),
      references: get('references'), priority: get('priority') as Priority, date: get('date'),
    }))
  }
  return <Modal title="Nova ideia de vídeo" subtitle="Dê o primeiro passo para o seu próximo vídeo." onClose={onClose}>
    <form className="form-stack" onSubmit={submit}>
      <div>
        <Field label="Pesquisar jogo" hint={!token || !workerUrl ? 'Opcional. O catálogo de demonstração inclui cinco jogos.' : 'Opcional. Digite pelo menos duas letras.'}>
          <span className="input-icon"><Icon icon={Search} size={17} /><input autoFocus type="search" maxLength={100} value={query} placeholder="Ex. Terraria, Stardew Valley…" onChange={(event) => { setGame(null); setQuery(event.target.value) }} /></span>
        </Field>
        {game ? <div className="game-result chosen"><Cover game={game} /><div><strong>{game.name}</strong><small>{game.year || game.source}</small><small className="green found"><Icon icon={CheckCircle2} size={14} /> Jogo encontrado</small></div>
          <Button variant="quiet" onClick={() => { setQuery(''); setGame(null) }}>Remover</Button>
        </div> : result.loading ? <Spinner text="Pesquisando jogos…" /> : result.games.length ? <ul className="game-results" aria-label="Sugestões de jogos">
          {result.games.map((item) => <li key={item.id ?? item.name}><button className="game-result" type="button" onClick={() => { setGame(item); setQuery(item.name) }}>
            <Cover game={item} /><span><strong>{item.name}</strong><small>{item.year || item.source}</small></span><Icon icon={Plus} size={17} />
          </button></li>)}
        </ul> : result.message ? <p className="form-hint" role="status">{result.message}</p> : null}
      </div>
      <Field label="Título provisório"><input name="title" required maxLength={180} placeholder="O título do seu próximo vídeo" /></Field>
      <Field label="Conceito central"><textarea name="concept" rows={2} maxLength={12000} placeholder="Qual ideia você quer explorar?" /></Field>
      <Field label="Anotações"><textarea name="notes" rows={2} maxLength={30000} placeholder="Ideias soltas, cenas e lembretes…" /></Field>
      <Field label="Referências externas" hint="Um link por linha."><textarea name="references" rows={2} maxLength={12000} placeholder="https://…" /></Field>
      <div className="form-grid">
        <Field label="Prioridade"><PrioritySelect name="priority" defaultValue="media" /></Field>
        <Field label="Status"><StageSelect name="stage" defaultValue={stage} /></Field>
        <Field label="Publicação prevista"><input name="date" type="date" min="2000-01-01" max="2199-12-31" /></Field>
      </div>
      <Field label="URL da capa" hint="Opcional. Substitui a imagem do jogo."><span className="input-icon"><Icon icon={Image} size={17} /><input type="url" maxLength={1800} placeholder="https://…" value={cover} onChange={(event) => setCover(event.target.value)} /></span></Field>
      {error && <p className="error-message" role="alert">{error}</p>}
      <div className="modal-footer"><a href="https://rawg.io/" target="_blank" rel="noopener noreferrer">Catálogo RAWG</a><div><Button onClick={onClose}>Cancelar</Button><Button type="submit" variant="primary"><Icon icon={Plus} /> Criar ideia</Button></div></div>
    </form>
  </Modal>
}

export function EventForm({ event, date = today(), videos, onClose, onSave, onDelete }: {
  event?: StudioEvent; date?: string; videos: Video[]; onClose: () => void; onSave: (event: StudioEvent) => void; onDelete: (id: string) => void
}) {
  const [confirmation, setConfirmation] = useState(false)
  function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    const data = new FormData(formEvent.currentTarget)
    const get = (key: string) => String(data.get(key) || '').trim()
    if (!get('title')) return
    onSave({ id: event?.id || crypto.randomUUID(), title: get('title'), date: get('date'), time: get('time'), kind: get('kind') as EventType, videoId: get('video'), notes: get('notes') })
  }
  return <Modal title={event ? 'Editar evento' : 'Novo evento'} subtitle="Os horários usam o fuso de Brasília." onClose={onClose}>
    <form className="form-stack" onSubmit={submit}>
      <Field label="Nome do evento"><input name="title" required autoFocus maxLength={180} defaultValue={event?.title} /></Field>
      <div className="form-grid">
        <Field label="Tipo"><Select name="kind" defaultValue={event?.kind}>{Object.entries(eventTypes).map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}</Select></Field>
        <Field label="Data"><input type="date" name="date" required min="2000-01-01" max="2199-12-31" defaultValue={event?.date || date} /></Field>
        <Field label="Hora"><input type="time" name="time" defaultValue={event?.time} /></Field>
      </div>
      <Field label="Vídeo relacionado"><Select name="video" defaultValue={event?.videoId ?? ''}><option value="">Nenhum</option>{videos.map((video) => <option key={video.id} value={video.id}>{video.title}</option>)}</Select></Field>
      <Field label="Anotações"><textarea name="notes" rows={3} maxLength={12000} defaultValue={event?.notes} /></Field>
      {event && <div className="event-extras">
        <a className="btn btn-secondary" href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer"><Icon icon={ExternalLink} size={15} /> Google Agenda</a>
        {confirmation ? <Button variant="danger" onClick={() => onDelete(event.id)}>Confirmar exclusão</Button> : <Button variant="quiet" onClick={() => setConfirmation(true)}><Icon icon={Trash2} size={15} /> Excluir</Button>}
      </div>}
      <div className="modal-footer"><span /><div><Button onClick={onClose}>Cancelar</Button><Button type="submit" variant="primary">Salvar evento</Button></div></div>
    </form>
  </Modal>
}
