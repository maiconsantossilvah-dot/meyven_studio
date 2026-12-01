import { CalendarClock, CalendarDays, CircleCheck, ClipboardList, Clapperboard, Film, ListTodo, Plus } from 'lucide-react'
import { Board } from './board'
import { MiniCalendar } from './calendar'
import { dueTasks, publicationEvents, shortDate, statsOf, today, type Stage, type StudioData, type Video } from './model'
import { Button, Empty, Icon, Link, PageHeading } from './ui'

type ArticleProps = { data: StudioData; onNew: (stage?: Stage) => void; onMove: (videoId: string, stage: Stage) => void; onChoose: (video: Video) => void }
export function Dashboard({ data, onNew, onMove, onChoose }: ArticleProps) {
  const stats = statsOf(data.videos)
  const events = [...publicationEvents(data.videos), ...data.events]
  const latestDate = data.videos.find((video) => video.id === 'sample-stardew-valley')?.date
  const calendarDate = latestDate && today().slice(0, 7) !== latestDate.slice(0, 7) ? latestDate : today()
  const metrics = [
    { label: 'Planejados', value: stats.planned, icon: CalendarDays, tone: 'orange', description: 'Planejamento e agendamento', to: 'producao?grupo=planejados' },
    { label: 'Em produção', value: stats.active, icon: Clapperboard, tone: 'blue', description: 'Produção, edição e revisão', to: 'producao?grupo=ativos' },
    { label: 'Publicados', value: stats.published, icon: CircleCheck, tone: 'green', description: 'Vídeos no canal', to: 'publicados' },
    { label: 'Tarefas pendentes', value: stats.pending, icon: ClipboardList, tone: 'purple', description: 'Itens dos checklists', to: 'producao' },
    { label: 'Próxima publicação', value: stats.next ? shortDate(stats.next.date) : 'Sem data', icon: CalendarClock, tone: 'teal', description: stats.next?.game?.name || stats.next?.title || 'Nenhum vídeo previsto', to: stats.next ? 'video/' + stats.next.id : 'calendario' },
  ]
  return <>
    <PageHeading title="Dashboard" subtitle="Central de produção criativa do seu canal." actions={
      <Button variant="primary" onClick={() => onNew()}><Icon icon={Plus} /> Nova ideia</Button>
    } />
    <div className="metrics">
      {metrics.map(({ label, value, icon, tone, description, to }) =>
        <Link to={to} className="metric" key={label}><div className="metric-head"><div className={'metric-icon ' + tone}><Icon icon={icon} size={18} /></div><span>{label}</span></div><strong>{value}</strong><small>{description}</small></Link>)}
    </div>
    <div className="dashboard-content">
      <Board videos={data.videos} onNew={onNew} onMove={onMove} onChoose={onChoose} compact />
      <aside className="dashboard-rail">
        <MiniCalendar events={events} baseDate={calendarDate} />
        <section className="side-panel" aria-label="Próximas tarefas">
          <div className="side-panel-title"><div className="side-icon purple"><Icon icon={ListTodo} size={17} /></div><h2>Próximas tarefas</h2></div>
          <TaskReminders videos={data.videos} limit={4} />
        </section>
      </aside>
    </div>
  </>
}

export function TaskReminders({ videos, limit }: { videos: Video[]; limit?: number }) {
  const all = dueTasks(videos)
  const items = typeof limit === 'number' ? all.slice(0, limit) : all
  const now = today()
  if (!items.length) return <Empty icon={ListTodo} title="Nenhuma tarefa com prazo" text="Defina uma data no checklist de um vídeo." />
  return <ul className="reminders">
    {items.map(({ video, task }) => <li key={task.id}><Link to={'video/' + video.id + '/checklist'}>
      <span className={'reminder-icon ' + (task.due < now ? 'priority-alta' : 'blue')}><Icon icon={Film} size={15} /></span>
      <span className="reminder-info"><strong>{task.title}</strong><small>{video.game?.name || video.title}</small></span>
      <span className={'reminder-date ' + (task.due < now ? 'late' : '')}>{task.due < now ? 'Atrasada' : task.due === now ? 'Hoje' : shortDate(task.due)}</span>
    </Link></li>)}
  </ul>
}
