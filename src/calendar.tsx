import { CalendarDays, ChevronLeft, ChevronRight, Clock3, ExternalLink, Plus, Video as VideoIcon } from 'lucide-react'
import { useState } from 'react'
import { eventTypes, formatDate, googleCalendarUrl, monthDays, monthHeading, shortDate, shiftDay, shiftMonth, startWeek, today, type StudioEvent } from './model'
import { Button, Empty, Icon, IconButton, Link, PageHeading } from './ui'

const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
const sortEvents = (a: StudioEvent, b: StudioEvent) => (a.date + a.time).localeCompare(b.date + b.time) || a.title.localeCompare(b.title)
type View = 'month' | 'week' | 'agenda'

export function MiniCalendar({ events, baseDate }: { events: StudioEvent[]; baseDate: string }) {
  const [month, setMonth] = useState(baseDate)
  const now = today()
  const monthEvents = events.filter((event) => event.date.startsWith(month.slice(0, 7))).sort(sortEvents)
  return <section className="side-panel mini-calendar" aria-label="Calendário editorial">
    <div className="side-panel-title"><div className="side-icon green"><Icon icon={CalendarDays} size={17} /></div><h2>Calendário editorial</h2></div>
    <div className="mini-month"><strong>{monthHeading(month)}</strong>
      <div><IconButton icon={ChevronLeft} label="Mês anterior" onClick={() => setMonth(shiftMonth(month, -1))} /><IconButton icon={ChevronRight} label="Próximo mês" onClick={() => setMonth(shiftMonth(month, 1))} /></div>
    </div>
    <div className="mini-grid">
      {weekdays.map((day) => <span className="day-label" key={day}>{day.slice(0, 1)}</span>)}
      {monthDays(month).map((day) => {
        const matches = monthEvents.filter((event) => event.date === day)
        const publication = matches.some((event) => event.kind === 'publicacao')
        return <Link to={'calendario/' + day} key={day} aria-current={day === now ? 'date' : undefined}
          aria-label={formatDate(day, { day: 'numeric', month: 'long', year: 'numeric' }) + (matches.length ? ', ' + matches.length + ' eventos' : '')}
          className={'mini-day ' + (day.startsWith(month.slice(0, 7)) ? '' : 'outside ') + (day === now ? 'today ' : '') + (publication ? 'has-publication' : matches.length ? 'has-event' : '')}>
          {Number(day.slice(-2))}{matches.length > 0 && <i />}
        </Link>
      })}
    </div>
    <div className="calendar-key"><span /><span>Publicação</span></div>
    <Link className="panel-link" to={'calendario/' + month}>Abrir calendário</Link>
  </section>
}

export function CalendarPage({ events, initial, onEdit, onNew }: {
  events: StudioEvent[]; initial: string; onEdit: (event: StudioEvent) => void; onNew: (date: string) => void
}) {
  const [anchor, setAnchor] = useState(initial)
  const [view, setView] = useState<View>(initial === today() ? 'month' : 'agenda')
  const now = today()
  const week = startWeek(anchor)
  const days = view === 'week' ? Array.from({ length: 7 }, (_, index) => shiftDay(week, index)) : monthDays(anchor)
  const endAgenda = shiftMonth(anchor, 1)
  const relevant = events.filter((event) => view === 'agenda' ? event.date >= anchor && event.date < endAgenda : days.includes(event.date)).sort(sortEvents)
  const go = (direction: number) => setAnchor(view === 'week' ? shiftDay(anchor, direction * 7) : shiftMonth(anchor, direction))
  const heading = view === 'week' ? shortDate(week) + ' – ' + shortDate(shiftDay(week, 6)) : monthHeading(anchor)
  function openEvent(event: StudioEvent) {
    if (event.id.startsWith('publication-')) { location.hash = '#/video/' + event.videoId; return }
    onEdit(event)
  }
  return <>
    <PageHeading title="Calendário editorial" subtitle="Organize as etapas de produção e as datas de publicação."
      actions={<Button variant="primary" onClick={() => onNew(anchor)}><Icon icon={Plus} /> Novo evento</Button>} />
    <section className="panel calendar-page">
      <div className="calendar-toolbar">
        <div className="calendar-range"><IconButton icon={ChevronLeft} label="Período anterior" onClick={() => go(-1)} /><h2>{heading}</h2>
          <IconButton icon={ChevronRight} label="Próximo período" onClick={() => go(1)} /><Button onClick={() => setAnchor(now)}>Hoje</Button>
        </div>
        <div className="segment" aria-label="Visualização do calendário">
          {([['month', 'Mês'], ['week', 'Semana'], ['agenda', 'Agenda']] as const).map(([value, label]) =>
            <button type="button" key={value} aria-pressed={view === value} onClick={() => setView(value)}>{label}</button>)}
        </div>
      </div>
      {view === 'agenda' ? <div className="agenda-list">
        <label className="agenda-from">A partir de <input type="date" value={anchor} onChange={(event) => event.target.value && setAnchor(event.target.value)} /></label>
        {!relevant.length && <Empty icon={CalendarDays} title="Nenhum compromisso neste período" text="Adicione um evento ou defina uma data de publicação no vídeo." />}
        {relevant.map((event) => <AgendaRow key={event.id} event={event} onOpen={() => openEvent(event)} />)}
      </div> : <div className="calendar-grid-scroll"><div className={'calendar-grid ' + (view === 'week' ? 'week-grid' : '')}>
        {weekdays.map((day) => <div className="weekday" key={day}>{day}</div>)}
        {days.map((day) => <div className={'calendar-cell ' + (!day.startsWith(anchor.slice(0, 7)) && view === 'month' ? 'outside' : '')} key={day}>
          <button type="button" className={'calendar-day ' + (day === now ? 'today' : '')} title="Adicionar evento" aria-label={'Adicionar evento em ' + formatDate(day)} onClick={() => onNew(day)}>{Number(day.slice(-2))}</button>
          {relevant.filter((event) => event.date === day).map((event) => <button className={'calendar-event ' + eventTypes[event.kind].tone} type="button" key={event.id} onClick={() => openEvent(event)} title={event.title}><i />{event.time && <span>{event.time} </span>}{event.title}</button>)}
        </div>)}
      </div></div>}
      <div className="calendar-footer"><Icon icon={Clock3} size={15} /> Horário de Brasília · America/Sao_Paulo</div>
    </section>
  </>
}

function AgendaRow({ event, onOpen }: { event: StudioEvent; onOpen: () => void }) {
  const kind = eventTypes[event.kind]
  return <article className="agenda-row">
    <div className="agenda-day"><strong>{Number(event.date.slice(-2))}</strong><span>{formatDate(event.date, { month: 'short' })}</span></div>
    <button type="button" onClick={onOpen} className="agenda-title"><strong>{event.title}</strong><span className={kind.tone}><Icon icon={event.kind === 'publicacao' ? VideoIcon : Clock3} size={14} />{kind.label}{event.time && ' · ' + event.time}</span></button>
    <a href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary" aria-label={'Google Agenda: ' + event.title}><Icon icon={ExternalLink} size={15} /><span>Google Agenda</span></a>
  </article>
}
