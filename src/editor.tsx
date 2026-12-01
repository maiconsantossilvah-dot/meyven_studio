import { ArrowDown, ArrowLeft, ArrowUp, CalendarDays, Check, CheckSquare, ExternalLink, FileText, Image, Link2, ListTodo, Plus, Trash2, Youtube } from 'lucide-react'
import { createContext, useContext, useEffect, useId, useRef, useState, type ComponentProps } from 'react'
import { formatDate, progress, safeUrl, today, type Priority, type Stage, type Task, type Video } from './model'
import { Button, DateText, Empty, Field, Icon, IconButton, Link, Modal, PrioritySelect, ProgressBar, StageBadge, StageSelect, VideoCover } from './ui'

export const DraftContext = createContext<(key: string, pending: boolean) => void>(() => {})
type TextProps = {
  value: string; save: (value: string) => void; validate?: (value: string) => boolean; invalidText?: string;
  ariaLabel?: string; placeholder?: string; maxLength?: number; rows?: number; type?: ComponentProps<'input'>['type']; className?: string
}

export function AutoText({ value, save, validate, invalidText, ariaLabel, placeholder, maxLength = 40000, rows, type = 'text', className }: TextProps) {
  const [draft, setDraft] = useState(value)
  const timer = useRef<number | undefined>(undefined)
  const current = useRef(value)
  const submitted = useRef(value)
  const saveRef = useRef(save)
  const validateRef = useRef(validate)
  const tracking = useContext(DraftContext)
  const id = useId()
  saveRef.current = save
  validateRef.current = validate
  useEffect(() => {
    if (timer.current || (validateRef.current && !validateRef.current(current.current))) return
    current.current = value
    submitted.current = value
    setDraft(value)
  }, [value])
  useEffect(() => {
    const flush = () => {
      clearTimeout(timer.current)
      timer.current = undefined
      if (current.current !== submitted.current && (!validateRef.current || validateRef.current(current.current))) {
        submitted.current = current.current
        saveRef.current(current.current)
      }
      tracking(id, false)
    }
    window.addEventListener('pagehide', flush)
    return () => { flush(); window.removeEventListener('pagehide', flush) }
  }, [id, tracking])
  function flush() {
    clearTimeout(timer.current)
    timer.current = undefined
    if (current.current !== submitted.current && (!validate || validate(current.current))) {
      submitted.current = current.current
      save(current.current)
    }
    tracking(id, false)
  }
  function update(text: string) {
    current.current = text
    setDraft(text)
    clearTimeout(timer.current)
    tracking(id, !validate || validate(text))
    timer.current = window.setTimeout(flush, 400)
  }
  const invalid = !!validate && !validate(draft)
  const props = { value: draft, placeholder, maxLength, onBlur: flush, 'aria-label': ariaLabel, className, 'aria-invalid': invalid || undefined }
  return <>
    {rows ? <textarea {...props} rows={rows} onChange={(event) => update(event.target.value)} />
      : <input {...props} type={type} onChange={(event) => update(event.target.value)} />}
    {invalid && invalidText && <small className="error-message" role="alert">{invalidText}</small>}
  </>
}

const tabs = [
  { id: 'visao-geral', label: 'Visão geral', icon: Image },
  { id: 'roteiro', label: 'Roteiro', icon: FileText },
  { id: 'checklist', label: 'Checklist', icon: ListTodo },
  { id: 'publicacao', label: 'Publicação', icon: Youtube },
] as const

export function VideoEditor({ video, tab, update, onDelete, sync }: {
  video: Video; tab: string; update: (values: Partial<Video>) => void; onDelete: () => void; sync: React.ReactNode
}) {
  const [confirm, setConfirm] = useState(false)
  const result = progress(video.tasks)
  const selected = tabs.some((item) => item.id === tab) ? tab : 'visao-geral'
  const saveText = (key: keyof Pick<Video, 'title' | 'cover' | 'concept' | 'notes' | 'references' | 'script' | 'thumbnail' | 'description' | 'youtube'>) =>
    (value: string) => update({ [key]: value })
  const references = video.references.split('\n').map((value) => safeUrl(value.trim())).filter(Boolean)
  return <>
    <div className="detail-back"><Link to="producao"><Icon icon={ArrowLeft} size={17} /> Produção</Link>{sync}</div>
    <section className="detail-hero panel">
      <VideoCover video={video} />
      <div className="detail-heading">
        <div className="detail-tags"><StageBadge stage={video.stage} />{video.game && <span>{video.game.name}</span>}</div>
        <h1>{video.title}</h1>
        <DateText>{video.date ? formatDate(video.date, { day: 'numeric', month: 'long', year: 'numeric' }) : 'Publicação sem data definida'}</DateText>
        <div className="detail-progress"><div><span>Progresso da produção</span><strong>{result.percent}%</strong></div><ProgressBar value={result.percent} /><small>{result.done} de {result.total} tarefas concluídas</small></div>
      </div>
    </section>
    <nav className="detail-tabs" aria-label="Seções do vídeo">
      {tabs.map(({ id, label, icon }) => <Link key={id} to={'video/' + video.id + '/' + id} aria-current={id === selected ? 'page' : undefined}><Icon icon={icon} size={17} />{label}</Link>)}
    </nav>
    {selected === 'visao-geral' && <div className="detail-layout">
      <section className="panel editor-panel">
        <h2>Informações do vídeo</h2>
        <Field label="Título provisório"><AutoText value={video.title} save={saveText('title')} maxLength={180} validate={(value) => !!value.trim()} invalidText="O título é obrigatório." /></Field>
        <Field label="Nome do jogo"><AutoText value={video.game?.name ?? ''} save={(value) => {
          const name = value.trim()
          update({ game: name ? (video.game?.name === name ? video.game : { id: null, name, year: '', image: '', source: 'Manual' }) : null })
        }} maxLength={100} /></Field>
        <Field label="Conceito central"><AutoText value={video.concept} save={saveText('concept')} rows={4} maxLength={12000} placeholder="O que você quer transmitir com esse vídeo?" /></Field>
        <Field label="Anotações"><AutoText value={video.notes} save={saveText('notes')} rows={4} maxLength={30000} placeholder="Ideias, lembretes e observações…" /></Field>
        <Field label="Referências" hint="Um link por linha."><AutoText value={video.references} save={saveText('references')} rows={3} maxLength={12000} placeholder="https://…" /></Field>
        {references.length > 0 && <ul className="reference-links">{references.map((url, index) => <li key={index}><a href={url} target="_blank" rel="noopener noreferrer"><Icon icon={Link2} size={15} />{url}</a></li>)}</ul>}
      </section>
      <section className="panel editor-panel">
        <h2>Produção</h2>
        <Field label="Status"><StageSelect value={video.stage} onChange={(event) => update({ stage: event.target.value as Stage })} /></Field>
        <Field label="Prioridade"><PrioritySelect value={video.priority} onChange={(event) => update({ priority: event.target.value as Priority })} /></Field>
        {([['start', 'Início da produção'], ['review', 'Data de revisão'], ['date', 'Publicação prevista']] as const).map(([key, label]) =>
          <Field key={key} label={label}><input type="date" min="2000-01-01" max="2199-12-31" value={video[key]} onChange={(event) => {
            if (event.target.validity.valid) update({ [key]: event.target.value })
          }} /></Field>)}
        <Field label="URL da capa"><AutoText type="url" value={video.cover} save={saveText('cover')} maxLength={1800} validate={(value) => !value.trim() || !!safeUrl(value.trim())} invalidText="Use um endereço HTTP ou HTTPS." placeholder="https://…" /></Field>
        <Button variant="danger" onClick={() => setConfirm(true)}><Icon icon={Trash2} size={17} /> Excluir vídeo</Button>
      </section>
    </div>}
    {selected === 'roteiro' && <section className="panel editor-panel script-panel"><h2>Editor de roteiro</h2>
      <AutoText value={video.script} save={saveText('script')} ariaLabel="Roteiro do vídeo" maxLength={200000} rows={18} placeholder="Escreva a abertura, as cenas e a narração do seu vídeo…" />
    </section>}
    {selected === 'checklist' && <Checklist tasks={video.tasks} save={(tasks) => update({ tasks })} />}
    {selected === 'publicacao' && <section className="panel editor-panel">
      <h2>Materiais para o YouTube</h2>
      <Field label="Ideias de thumbnail"><AutoText value={video.thumbnail} save={saveText('thumbnail')} rows={4} maxLength={30000} placeholder="Enquadramento, textos, cores e referências…" /></Field>
      <Field label="Descrição para o YouTube"><AutoText value={video.description} save={saveText('description')} rows={8} maxLength={5000} placeholder="Escreva a descrição que vai acompanhar o vídeo…" /></Field>
      <Field label="URL do vídeo publicado"><AutoText value={video.youtube} save={saveText('youtube')} type="url" maxLength={1800} validate={(value) => !value.trim() || !!safeUrl(value.trim())} invalidText="Use um endereço HTTP ou HTTPS." placeholder="https://youtu.be/…" /></Field>
      {safeUrl(video.youtube) && <a className="btn btn-secondary" href={safeUrl(video.youtube)} target="_blank" rel="noopener noreferrer"><Icon icon={ExternalLink} size={16} /> Abrir vídeo publicado</a>}
    </section>}
    {confirm && <Modal title="Excluir vídeo?" subtitle="O roteiro, as anotações e o checklist deste vídeo serão removidos." onClose={() => setConfirm(false)}>
      <div className="modal-footer"><span /><div><Button onClick={() => setConfirm(false)}>Cancelar</Button><Button variant="danger" onClick={onDelete}>Excluir vídeo</Button></div></div>
    </Modal>}
  </>
}

function Checklist({ tasks, save }: { tasks: Task[]; save: (tasks: Task[]) => void }) {
  const [newTask, setNewTask] = useState('')
  const [liveTasks, setLiveTasks] = useState(tasks)
  const recent = useRef(tasks)
  useEffect(() => { recent.current = tasks; setLiveTasks(tasks) }, [tasks])
  function apply(next: Task[]) { recent.current = next; setLiveTasks(next); save(next) }
  const update = (id: string, values: Partial<Task>) => apply(recent.current.map((task) => task.id === id ? { ...task, ...values } : task))
  const move = (id: string, offset: number) => {
    const next = [...recent.current]
    const index = next.findIndex((task) => task.id === id)
    const target = index + offset
    if (index < 0 || target < 0 || target >= next.length) return
    const [task] = next.splice(index, 1)
    next.splice(target, 0, task)
    apply(next)
  }
  function add(event: React.FormEvent) {
    event.preventDefault()
    if (!newTask.trim() || recent.current.length >= 150) return
    apply([...recent.current, { id: crypto.randomUUID(), title: newTask.trim(), done: false, due: '' }])
    setNewTask('')
  }
  return <section className="panel editor-panel checklist-panel">
    <h2>Checklist de produção</h2>
    {!liveTasks.length && <Empty icon={CheckSquare} title="Nenhuma tarefa" text="Adicione a primeira ação do processo de produção." />}
    <ul className="checklist">
      {liveTasks.map((task, index) => <li key={task.id} className={task.done ? 'completed-task' : ''}>
        <label className="task-check"><input type="checkbox" checked={task.done} aria-label={'Concluir ' + task.title} onChange={(event) => update(task.id, { done: event.target.checked })} /><span><Icon icon={Check} size={15} /></span></label>
        <AutoText ariaLabel={'Editar tarefa ' + (index + 1)} value={task.title} save={(title) => update(task.id, { title: title.trim() })} maxLength={200} validate={(value) => !!value.trim()} className="task-title" />
        <span className={'task-due ' + (!task.done && task.due && task.due < today() ? 'late' : '')}><Icon icon={CalendarDays} size={15} />
          <input type="date" aria-label={'Prazo de ' + task.title} value={task.due} min="2000-01-01" max="2199-12-31" onChange={(event) => {
            if (event.target.validity.valid) update(task.id, { due: event.target.value })
          }} /></span>
        <div className="task-actions"><IconButton icon={ArrowUp} label={'Subir ' + task.title} disabled={index === 0} onClick={() => move(task.id, -1)} />
          <IconButton icon={ArrowDown} label={'Descer ' + task.title} disabled={index === liveTasks.length - 1} onClick={() => move(task.id, 1)} />
          <IconButton icon={Trash2} label={'Excluir tarefa ' + task.title} onClick={() => apply(recent.current.filter((item) => item.id !== task.id))} /></div>
      </li>)}
    </ul>
    {liveTasks.length >= 150 ? <p>Limite de 150 tarefas atingido.</p> :
      <form className="checklist-new" onSubmit={add}><input value={newTask} onChange={(event) => setNewTask(event.target.value)} maxLength={200} aria-label="Nova tarefa" placeholder="Nome da nova tarefa" required />
        <Button type="submit" variant="primary"><Icon icon={Plus} size={17} /> Adicionar tarefa</Button></form>}
  </section>
}
