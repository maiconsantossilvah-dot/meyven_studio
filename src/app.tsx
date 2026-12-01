import { Bell, CalendarDays, Check, Clapperboard, Cloud, CloudOff, Download, Ellipsis, FileText, FlaskConical, LayoutDashboard, Lightbulb, LogIn, LogOut, NotebookPen, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings, Video as VideoIcon, WifiOff } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Board } from './board'
import { CalendarPage } from './calendar'
import { Dashboard, TaskReminders } from './dashboard'
import { DraftContext, VideoEditor } from './editor'
import type { CloudSession } from './firebase'
import { EventForm, IdeaForm } from './forms'
import { NotesPage, VideoLibrary } from './library'
import { dueTasks, emptyData, formatDate, publicationEvents, stageInfo, stages, today, type Stage, type StudioData, type StudioEvent, type SyncState, type Video } from './model'
import { localRepository, type Repository } from './store'
import { Button, Empty, Field, Icon, IconButton, Link, LocalSaved, Modal, PageHeading, Select, Spinner, StageSelect } from './ui'

const routes = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'ideias', label: 'Ideias', icon: Lightbulb },
  { id: 'producao', label: 'Produção', icon: Clapperboard },
  { id: 'calendario', label: 'Calendário', icon: CalendarDays },
  { id: 'roteiros', label: 'Roteiros', icon: FileText },
  { id: 'anotacoes', label: 'Anotações', icon: NotebookPen },
  { id: 'publicados', label: 'Vídeos publicados', icon: VideoIcon },
] as const
const settings = { id: 'configuracoes', label: 'Configurações', icon: Settings }
const cloudConfigured = !!(import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_AUTH_DOMAIN &&
  import.meta.env.VITE_FIREBASE_PROJECT_ID && import.meta.env.VITE_FIREBASE_APP_ID)
let demo: Repository | undefined
const navigation = () => location.hash.replace(/^#\/?/, '').split('?')[0].split('/')
const go = (path: string) => { location.hash = '#/' + path }
type InstallEvent = Event & { prompt(): Promise<unknown>; userChoice: Promise<{ outcome: string }> }
type Dialog = { kind: 'idea'; stage: Stage } | { kind: 'move'; video: Video } |
  { kind: 'event'; event?: StudioEvent; date?: string } | { kind: 'search' | 'reminders' | 'menu' }
const dateParam = (arg: string) => /^(20|21)\d{2}-\d{2}-\d{2}$/.test(arg) && Number.isFinite(Date.parse(arg)) && new Date(arg).toISOString().slice(0, 10) === arg

function Brand({ iconOnly = false }: { iconOnly?: boolean }) {
  return <Link className="brand" to="dashboard" aria-label="Meyven Studio, dashboard">
    <img src={import.meta.env.BASE_URL + 'icon.svg'} alt="" width="38" height="38" />
    {!iconOnly && <div><strong>Meyven<span> Studio</span></strong><small>Central de produção</small></div>}
  </Link>
}

export function App() {
  const [route, setRoute] = useState(navigation)
  const [mode, setMode] = useState<'demo' | 'cloud'>(cloudConfigured ? 'cloud' : 'demo')
  const [auth, setAuth] = useState<CloudSession>({ state: cloudConfigured ? 'checking' : 'signed-out' })
  const [loginError, setLoginError] = useState('')
  const [authModule, setAuthModule] = useState<typeof import('./firebase')>()
  const [workspace, setWorkspace] = useState<{ data: StudioData; state: SyncState; error?: string }>({ data: emptyData, state: 'loading' })
  const [online, setOnline] = useState(navigator.onLine)
  const [install, setInstall] = useState<InstallEvent>()
  const [installed, setInstalled] = useState(window.matchMedia('(display-mode: standalone)').matches)
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('meyven-sidebar') === 'closed' } catch { return false }
  })
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [toast, setToast] = useState<{ text: string; error?: boolean }>()
  const [pending, setPending] = useState(0)
  const [saveProblem, setSaveProblem] = useState(false)
  const [draftCount, setDraftCount] = useState(0)
  const drafts = useRef(new Set<string>())
  const toastTimer = useRef<number | undefined>(undefined)
  const loadedRepo = useRef<Repository | undefined>(undefined)
  const [loadVersion, setLoadVersion] = useState(0)
  const privateUser = auth.state === 'allowed' ? auth : undefined
  const repo = mode === 'demo' ? (demo ??= localRepository()) : privateUser?.repo
  const data = loadedRepo.current === repo ? workspace.data : emptyData
  const sync = loadedRepo.current === repo ? workspace.state : 'loading'
  const page = route[0] || 'dashboard'
  const current = data.videos.find((item) => item.id === route[1])
  const videoNav = page === 'video' ? 'producao' : page
  const label = page === 'video' ? (current?.game?.name || current?.title || 'Vídeo') : [...routes, settings].find((item) => item.id === page)?.label || 'Dashboard'
  const usingCloud = mode === 'cloud'

  const trackDraft = useCallback((key: string, active: boolean) => {
    if (active) drafts.current.add(key)
    else drafts.current.delete(key)
    setDraftCount(drafts.current.size)
  }, [])

  useEffect(() => {
    function changed() { setRoute(navigation()); setDialog(null); window.scrollTo(0, 0) }
    function networkChanged() { setOnline(navigator.onLine) }
    function canInstall(event: Event) { event.preventDefault(); setInstall(event as InstallEvent) }
    function didInstall() { setInstall(undefined); setInstalled(true) }
    window.addEventListener('hashchange', changed)
    window.addEventListener('online', networkChanged)
    window.addEventListener('offline', networkChanged)
    window.addEventListener('beforeinstallprompt', canInstall)
    window.addEventListener('appinstalled', didInstall)
    return () => {
      window.removeEventListener('hashchange', changed)
      window.removeEventListener('online', networkChanged)
      window.removeEventListener('offline', networkChanged)
      window.removeEventListener('beforeinstallprompt', canInstall)
      window.removeEventListener('appinstalled', didInstall)
    }
  }, [])
  useEffect(() => {
    if (!cloudConfigured) return
    let active = true
    let stop: (() => void) | undefined
    void import('./firebase').then((module) => {
      if (!active) return
      setAuthModule(module)
      stop = module.watchSession(setAuth)
    }).catch(() => { if (active) setAuth({ state: 'error' }) })
    return () => { active = false; stop?.() }
  }, [])
  useEffect(() => {
    loadedRepo.current = repo
    setSaveProblem(false)
    setWorkspace({ data: emptyData, state: 'loading' })
    return repo?.listen((next, state, error) => setWorkspace({ data: next, state, error }))
  }, [repo, loadVersion])
  useEffect(() => {
    if (!repo) return
    const keyboard = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setDialog({ kind: 'search' }) }
    }
    document.addEventListener('keydown', keyboard)
    return () => document.removeEventListener('keydown', keyboard)
  }, [repo])
  useEffect(() => { document.title = label + ' · Meyven Studio' }, [label])

  function notify(text: string, error = false) {
    clearTimeout(toastTimer.current)
    setToast({ text, error })
    toastTimer.current = window.setTimeout(() => setToast(undefined), error ? 7500 : 3200)
  }
  function mutate(action: () => Promise<void>, success?: string) {
    setPending((count) => count + 1)
    setSaveProblem(false)
    void action().then(() => { if (success) notify(success) })
      .catch(() => {
        setSaveProblem(true)
        notify('Não foi possível salvar a alteração. Verifique a conexão ou as permissões e tente novamente.', true)
      })
      .finally(() => setPending((count) => count - 1))
  }
  function toggleSidebar() {
    const next = !collapsed
    setCollapsed(next)
    try { localStorage.setItem('meyven-sidebar', next ? 'closed' : 'open') } catch { /* browser preference only */ }
  }
  async function signIn() {
    setLoginError('')
    try { await authModule?.login() }
    catch { setLoginError('Não foi possível entrar com o Google. Confira o domínio autorizado ou libere a janela de login.') }
  }
  async function requestInstall() {
    if (!install) return
    await install.prompt()
    const choice = await install.userChoice
    if (choice.outcome === 'accepted') setInstalled(true)
    setInstall(undefined)
  }

  if (!repo) return <main className="login-shell">
    <div className="panel login-panel"><Brand /><h1>Seu espaço de produção</h1>
      <p>Entre com a conta Google autorizada para acessar seus vídeos, roteiros e calendário.</p>
      {auth.state === 'checking' ? <Spinner text="Verificando o acesso…" /> : auth.state === 'denied' ? <>
        <p className="error-message">Esta conta ainda não foi autorizada no Firebase.</p>
        <Button onClick={() => void authModule?.logout()}><Icon icon={LogOut} /> Trocar conta</Button>
      </> : <>
        {auth.state === 'error' && <p className="error-message">O Firebase está indisponível. Confira a configuração ou a conexão.</p>}
        {loginError && <p className="error-message" role="alert">{loginError}</p>}
        <Button variant="primary" disabled={!authModule} onClick={() => void signIn()}><Icon icon={LogIn} /> Entrar com Google</Button>
      </>}
      <Button variant="quiet" onClick={() => setMode('demo')}><Icon icon={FlaskConical} /> Abrir demonstração</Button>
    </div>
  </main>

  const close = () => setDialog(null)
  const newIdea = (stage: Stage = 'ideias') => setDialog({ kind: 'idea', stage })
  const choose = (video: Video) => setDialog({ kind: 'move', video })
  const move = (id: string, stage: Stage) => mutate(() => repo.patch('videos', id, { stage }), 'Movido para ' + stageInfo(stage).label + '.')
  const dates = [...publicationEvents(data.videos), ...data.events]
  const due = dueTasks(data.videos)
  const overdue = due.filter(({ task }) => task.due <= today()).length
  const saveState = <SyncIndicator local={!usingCloud} sync={saveProblem ? 'error' : sync} working={pending > 0 || draftCount > 0} online={online} />
  const filters = new URLSearchParams(location.hash.split('?')[1])
  const filter = filters.get('etapa') as Stage | null
  const group = filters.get('grupo')
  const [validFilter] = stages.filter((stage) => stage.id === filter)
  const orderedVideos = [...data.videos].sort((a, b) => a.createdAt - b.createdAt)
  let content: ReactNode
  if (sync === 'loading') content = <div className="panel"><Spinner text="Carregando seu espaço de produção…" /></div>
  else if (sync === 'error') content = <div className="panel"><Empty title="Não foi possível carregar o estúdio" text={workspace.error || 'Tente novamente em instantes.'}
    action={<Button onClick={() => setLoadVersion((value) => value + 1)}>Tentar novamente</Button>} /></div>
  else if (page === 'video') content = current
    ? <VideoEditor key={current.id} video={current} tab={route[2]} update={(values) => mutate(() => repo.patch('videos', current.id, values))} onDelete={() => {
      mutate(() => repo.remove('videos', current.id), 'Vídeo excluído.'); go('producao')
    }} sync={saveState} />
    : <div className="panel"><Empty title="Vídeo indisponível" text="O vídeo foi removido ou ainda está carregando." action={<Link className="btn btn-secondary" to="producao">Abrir produção</Link>} /></div>
  else if (page === 'producao') content = <>
    <PageHeading title="Produção" subtitle="Acompanhe cada vídeo da ideia à publicação." actions={<Button variant="primary" onClick={() => newIdea()}><Icon icon={Plus} /> Nova ideia</Button>} />
    <div className="list-toolbar production-filter"><Field label="Filtrar etapa"><StagePicker value={validFilter?.id ?? (group === 'planejados' || group === 'ativos' ? group : '')} onChange={(stage) => {
      go('producao' + (stage === 'planejados' || stage === 'ativos' ? '?grupo=' + stage : stage ? '?etapa=' + stage : ''))
    }} /></Field></div>
    <Board videos={orderedVideos.filter((video) => validFilter ? video.stage === validFilter.id : group === 'planejados'
      ? ['planejamento', 'agendados'].includes(video.stage) : group === 'ativos' ? ['producao', 'edicao', 'revisao'].includes(video.stage) : true)}
      onNew={newIdea} onMove={move} onChoose={choose} />
  </>
  else if (page === 'calendario') content = <CalendarPage key={route[1] || 'hoje'} initial={dateParam(route[1]) ? route[1] : today()} events={dates}
    onEdit={(event) => setDialog({ kind: 'event', event })} onNew={(date) => setDialog({ kind: 'event', date })} />
  else if (page === 'ideias' || page === 'roteiros' || page === 'publicados') content = <VideoLibrary key={page} videos={orderedVideos}
    kind={page === 'ideias' ? 'ideas' : page === 'roteiros' ? 'scripts' : 'published'} onNew={() => newIdea()} onChoose={choose} />
  else if (page === 'anotacoes') content = <NotesPage notes={data.notes} sync={saveState} add={(note) => mutate(() => repo.add('notes', note))}
    update={(id, values) => mutate(() => repo.patch('notes', id, values))} remove={(id) => mutate(() => repo.remove('notes', id), 'Anotação excluída.')} />
  else if (page === 'configuracoes') content = <>
    <PageHeading title="Configurações" subtitle="Gerencie sua sessão, a instalação e os dados iniciais." />
    <div className="settings-grid">
      <section className="panel editor-panel"><h2>Conta e armazenamento</h2>
        <p>{usingCloud ? privateUser?.email : 'Demonstração · dados no IndexedDB deste navegador'}</p>
        {saveState}
        {usingCloud ? <Button onClick={() => { void authModule?.logout().catch(() => notify('Não foi possível sair da conta.', true)) }}><Icon icon={LogOut} /> Sair da conta</Button> :
          cloudConfigured ? <Button onClick={() => setMode('cloud')}><Icon icon={LogIn} /> Abrir espaço privado</Button> : <p>Configure o Firebase para ativar a sessão privada e a sincronização.</p>}
      </section>
      <section className="panel editor-panel"><h2>Instalação</h2>
        <p>{installed ? 'Meyven Studio está instalado.' : 'Use o Meyven Studio em uma janela independente, com o aplicativo disponível após a primeira visita.'}</p>
        {install ? <Button onClick={() => void requestInstall()}><Icon icon={Download} /> Instalar aplicativo</Button> :
          !installed && <p>Use “Instalar aplicativo” no menu do navegador. No Safari para iPhone, use Compartilhar › Adicionar à Tela de Início.</p>}
      </section>
      <section className="panel editor-panel"><h2>Dados iniciais</h2>
        <p>{data.seeded ? 'O conjunto inicial foi carregado. Os vídeos podem ser editados e removidos.' : 'Adicione as cinco ideias de exemplo ao seu espaço privado.'}</p>
        <Button disabled={data.seeded || !online || pending > 0} onClick={() => mutate(() => repo.seed(), 'Dados iniciais adicionados.')}><Icon icon={Plus} /> Carregar exemplos</Button>
      </section>
      <section className="panel editor-panel"><h2>Lembretes</h2><p>As tarefas com prazo aparecem no Dashboard e na central de lembretes enquanto você usa o estúdio.</p><Button onClick={() => setDialog({ kind: 'reminders' })}><Icon icon={Bell} /> Ver lembretes</Button></section>
    </div>
  </>
  else content = <Dashboard data={{ ...data, videos: orderedVideos }} onNew={newIdea} onMove={move} onChoose={choose} />

  return <DraftContext.Provider value={trackDraft}><div className={'shell ' + (collapsed ? 'sidebar-collapsed' : '')}>
    <a className="skip" href="#studio-main" onClick={(event) => { event.preventDefault(); document.getElementById('studio-main')?.focus() }}>Pular para o conteúdo</a>
    <aside className="sidebar">
      <div className="sidebar-top"><Brand iconOnly={collapsed} />
        {!collapsed && <IconButton icon={PanelLeftClose} label="Recolher menu" onClick={toggleSidebar} />}
      </div>
      {collapsed && <IconButton icon={PanelLeftOpen} label="Expandir menu" onClick={toggleSidebar} />}
      <nav aria-label="Navegação principal" className="sidebar-nav">
        {!collapsed && <div className="nav-group-label">ESTÚDIO</div>}
        {routes.map(({ id, label, icon }) => <Link to={id} key={id} title={label} aria-label={label} aria-current={videoNav === id ? 'page' : undefined}><Icon icon={icon} size={18} /><span>{label}</span></Link>)}
      </nav>
      <div className="sidebar-bottom">
        <nav aria-label="Preferências" className="sidebar-nav"><Link to={settings.id} title={settings.label} aria-label={settings.label} aria-current={page === settings.id ? 'page' : undefined}><Icon icon={settings.icon} size={18} /><span>{settings.label}</span></Link></nav>
        <Link to="configuracoes" className="profile-card" title={usingCloud ? privateUser?.name : 'Modo demonstração'}>
          <span className="profile-avatar">{usingCloud && privateUser?.photo ? <img src={privateUser.photo} alt="" referrerPolicy="no-referrer" /> : usingCloud ? privateUser?.name[0] : <Icon icon={FlaskConical} size={17} />}</span>
          {!collapsed && <span><strong>{usingCloud ? privateUser?.name : 'Demonstração'}</strong><small>{usingCloud ? 'Espaço privado' : 'Dados neste dispositivo'}</small></span>}
        </Link>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <div className="top-trail"><Brand /><span>Estúdio</span><i>/</i><strong>{label}</strong></div>
        <div className="top-actions">
          <span className="today-chip"><Icon icon={CalendarDays} size={15} />{formatDate(today(), { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          <Button className="global-search" onClick={() => setDialog({ kind: 'search' })} aria-label="Buscar vídeos"><Icon icon={Search} size={17} /><span>Buscar</span><kbd>Ctrl K</kbd></Button>
          <span className="bell-button"><IconButton label="Lembretes" icon={Bell} onClick={() => setDialog({ kind: 'reminders' })} />{overdue > 0 && <i />}</span>
        </div>
      </header>
      {!online && <div className="network-notice" role="status"><Icon icon={WifiOff} size={16} /> Sem conexão. {usingCloud ? 'As alterações locais serão sincronizadas ao reconectar.' : 'Os dados locais continuam disponíveis.'}</div>}
      <main id="studio-main" tabIndex={-1} className="main-content">{content}
        <footer className="studio-footer"><span>Meyven Studio</span><div><a href="https://rawg.io/" target="_blank" rel="noopener noreferrer">Dados de jogos por RAWG</a><span>·</span><a href="https://store.steampowered.com/" target="_blank" rel="noopener noreferrer">Capas de exemplo via Steam</a></div></footer>
      </main>
    </div>
    <nav className="mobile-nav" aria-label="Navegação móvel">
      {routes.slice(0, 4).map(({ id, label, icon }) => <Link key={id} to={id} aria-current={id === videoNav ? 'page' : undefined}><Icon icon={icon} size={19} /><span>{label}</span></Link>)}
      <button type="button" onClick={() => setDialog({ kind: 'menu' })} aria-current={routes.slice(0, 4).some((item) => item.id === videoNav) ? undefined : 'page'}><Icon icon={Ellipsis} size={20} /><span>Mais</span></button>
    </nav>
    {dialog?.kind === 'idea' && <IdeaForm stage={dialog.stage} token={usingCloud ? privateUser?.token : undefined} onClose={close} onSave={(video) => {
      mutate(() => repo.add('videos', video), 'Ideia criada.'); close(); go('video/' + video.id)
    }} />}
    {dialog?.kind === 'move' && <MoveDialog video={dialog.video} onClose={close} onMove={(stage) => { move(dialog.video.id, stage); close() }} />}
    {dialog?.kind === 'event' && <EventForm videos={orderedVideos} event={dialog.event} date={dialog.date} onClose={close} onSave={(event) => {
      mutate(() => dialog.event ? repo.patch('events', event.id, event) : repo.add('events', event), 'Evento salvo.'); close()
    }} onDelete={(id) => { mutate(() => repo.remove('events', id), 'Evento excluído.'); close() }} />}
    {dialog?.kind === 'search' && <SearchDialog videos={orderedVideos} onClose={close} />}
    {dialog?.kind === 'reminders' && <Modal title="Lembretes" subtitle="Tarefas pendentes que têm um prazo no checklist." onClose={close}><TaskReminders videos={data.videos} /></Modal>}
    {dialog?.kind === 'menu' && <Modal title="Mais páginas" onClose={close}><nav className="mobile-more" aria-label="Mais páginas">
      {[...routes.slice(4), settings].map(({ id, label, icon }) => <Link key={id} to={id} onClick={close}><Icon icon={icon} />{label}</Link>)}
    </nav></Modal>}
    {toast && <div className={'toast ' + (toast.error ? 'toast-error' : '')} role={toast.error ? 'alert' : 'status'}><Icon icon={toast.error ? CloudOff : Check} size={18} />{toast.text}</div>}
  </div></DraftContext.Provider>
}

function StagePicker({ value, onChange }: { value: string; onChange: (stage: string) => void }) {
  return <Select value={value} onChange={(event) => onChange(event.target.value)}><option value="">Todas as etapas</option>
    <option value="planejados">Planejados</option><option value="ativos">Em produção (todas)</option>
    {stages.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</Select>
}

function MoveDialog({ video, onMove, onClose }: { video: Video; onMove: (stage: Stage) => void; onClose: () => void }) {
  const [selected, setSelected] = useState(video.stage)
  return <Modal title="Alterar status" subtitle={video.title} onClose={onClose}><form className="form-stack" onSubmit={(event) => { event.preventDefault(); onMove(selected) }}>
    <Field label="Etapa de produção"><StageSelect value={selected} onChange={(event) => setSelected(event.target.value as Stage)} /></Field>
    <div className="modal-footer"><span /><div><Button onClick={onClose}>Cancelar</Button><Button type="submit" variant="primary" disabled={selected === video.stage}>Mover vídeo</Button></div></div>
  </form></Modal>
}

function SearchDialog({ videos, onClose }: { videos: Video[]; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const matches = videos.filter((video) => (video.title + ' ' + (video.game?.name || '')).toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')))
  return <Modal title="Buscar vídeos" onClose={onClose}>
    <label className="input-icon"><Icon icon={Search} size={17} /><input autoFocus type="search" value={query} aria-label="Nome do jogo ou título" placeholder="Nome do jogo ou título" onChange={(event) => setQuery(event.target.value)} /></label>
    <div className="search-results">{matches.slice(0, 24).map((video) => <Link key={video.id} to={'video/' + video.id} onClick={onClose}><Icon icon={Clapperboard} size={16} /><span>{video.title}</span><small>{stageInfo(video.stage).label}</small></Link>)}
      {!matches.length && <p>Nenhum vídeo encontrado.</p>}
    </div>
  </Modal>
}

function SyncIndicator({ local, sync, working, online }: { local: boolean; sync: SyncState; working: boolean; online: boolean }) {
  if (sync === 'error') return <span className="save-state late"><Icon icon={CloudOff} size={15} /> Erro de sincronização</span>
  if (working || sync === 'pending') return <span className="save-state" role="status"><Icon icon={Cloud} size={15} />{online || local ? 'Salvando…' : 'Aguardando conexão'}</span>
  if (local) return <LocalSaved />
  if (!online || sync === 'cached') return <span className="save-state"><Icon icon={CloudOff} size={15} /> Dados em cache</span>
  return <span className="save-state green"><Icon icon={Check} size={15} /> Sincronizado</span>
}
