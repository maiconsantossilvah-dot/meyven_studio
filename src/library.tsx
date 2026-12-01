import { FileText, Lightbulb, NotebookPen, Plus, Search, Trash2, Youtube } from 'lucide-react'
import { useState } from 'react'
import { VideoCard } from './board'
import { type Note, type Video } from './model'
import { AutoText } from './editor'
import { Button, Empty, Field, Icon, Link, Modal, PageHeading } from './ui'

export function VideoLibrary({ videos, kind, onNew, onChoose }: { videos: Video[]; kind: 'ideas' | 'scripts' | 'published'; onNew: () => void; onChoose: (video: Video) => void }) {
  const [query, setQuery] = useState('')
  const config = {
    ideas: { title: 'Ideias', subtitle: 'Reúna conceitos antes de levar um vídeo para produção.', empty: 'Nenhuma ideia cadastrada', icon: Lightbulb },
    scripts: { title: 'Roteiros', subtitle: 'Acesse e edite os roteiros dos seus vídeos.', empty: 'Nenhum roteiro disponível', icon: FileText },
    published: { title: 'Vídeos publicados', subtitle: 'Veja os vídeos que já foram ao ar e acesse os materiais de publicação.', empty: 'Nenhum vídeo publicado', icon: Youtube },
  }[kind]
  const filtered = videos.filter((video) => (kind === 'ideas' ? video.stage === 'ideias' : kind === 'published' ? video.stage === 'publicados' : true) &&
    (video.title + ' ' + (video.game?.name || '')).toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')))
  return <>
    <PageHeading title={config.title} subtitle={config.subtitle} actions={kind === 'ideas' ? <Button variant="primary" onClick={onNew}><Icon icon={Plus} /> Nova ideia</Button> : undefined} />
    <div className="list-toolbar"><label className="input-icon search-inline"><Icon icon={Search} size={17} /><input type="search" placeholder={'Buscar ' + config.title.toLocaleLowerCase('pt-BR') + '…'} aria-label="Filtrar vídeos" value={query} onChange={(event) => setQuery(event.target.value)} /></label><span>{filtered.length} {filtered.length === 1 ? 'vídeo' : 'vídeos'}</span></div>
    {!filtered.length && <div className="panel"><Empty icon={config.icon} title={query ? 'Nenhum resultado' : config.empty} text={query ? 'Experimente outro termo de busca.' : kind === 'published' ? 'Mova um vídeo para Publicados quando ele for ao ar.' : 'Cadastre uma ideia para começar.'} /></div>}
    {kind === 'scripts' ? <div className="script-list">
      {filtered.map((video) => <Link className="panel script-row" to={'video/' + video.id + '/roteiro'} key={video.id}>
        <div className="side-icon purple"><Icon icon={FileText} size={19} /></div><div><strong>{video.title}</strong><p>{video.script ? video.script.trim().split(/\s+/).length + ' palavras' : 'Roteiro em branco'}</p></div>
      </Link>)}
    </div> : <div className="library-grid">{filtered.map((video) => <VideoCard key={video.id} video={video} onChoose={onChoose} />)}</div>}
  </>
}

export function NotesPage({ notes, add, update, remove, sync }: {
  notes: Note[]; add: (note: Note) => void; update: (id: string, values: Partial<Note>) => void;
  remove: (id: string) => void; sync: React.ReactNode
}) {
  const [current, setCurrent] = useState('')
  const [confirm, setConfirm] = useState(false)
  const sorted = [...notes].sort((a, b) => b.updatedAt - a.updatedAt)
  const note = sorted.find((item) => item.id === current) || sorted[0]
  function newNote() {
    const id = crypto.randomUUID()
    add({ id, title: 'Nova anotação', content: '', updatedAt: Date.now() })
    setCurrent(id)
  }
  return <>
    <PageHeading title="Anotações" subtitle="Guarde ideias, pesquisas e lembretes independentes dos vídeos." actions={<Button variant="primary" onClick={newNote}><Icon icon={Plus} /> Nova anotação</Button>} />
    {note ? <div className="notes-layout">
      <nav className="panel note-list" aria-label="Lista de anotações">{sorted.map((item) => <button type="button" key={item.id} aria-current={item.id === note.id ? 'true' : undefined} onClick={() => setCurrent(item.id)}><Icon icon={NotebookPen} size={17} /><span>{item.title}</span></button>)}</nav>
      <section className="panel editor-panel" key={note.id}>
        {sync}
        <Field label="Título da anotação"><AutoText value={note.title} maxLength={180} validate={(title) => !!title.trim()} invalidText="O título é obrigatório." save={(title) => update(note.id, { title, updatedAt: Date.now() })} /></Field>
        <Field label="Conteúdo"><AutoText value={note.content} rows={15} maxLength={100000} placeholder="Escreva sua anotação…" save={(content) => update(note.id, { content, updatedAt: Date.now() })} /></Field>
        <Button variant="danger" onClick={() => setConfirm(true)}><Icon icon={Trash2} size={16} /> Excluir anotação</Button>
      </section>
    </div> : <div className="panel"><Empty icon={NotebookPen} title="Nenhuma anotação" text="Crie uma anotação para registrar sua primeira ideia." action={<Button onClick={newNote}><Icon icon={Plus} /> Nova anotação</Button>} /></div>}
    {confirm && note && <Modal title="Excluir anotação?" onClose={() => setConfirm(false)}><div className="modal-footer"><span /><div><Button onClick={() => setConfirm(false)}>Cancelar</Button><Button variant="danger" onClick={() => { remove(note.id); setConfirm(false) }}>Excluir anotação</Button></div></div></Modal>}
  </>
}
