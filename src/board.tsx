import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, pointerWithin, rectIntersection, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { ChevronLeft, ChevronRight, GripVertical, MoreHorizontal, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { shortDate, stages, type Stage, type Video } from './model'
import { DateText, Icon, IconButton, Link, PriorityBadge, VideoCover, VideoProgress } from './ui'

export function Board({ videos, onNew, onMove, onChoose, compact = false }: {
  videos: Video[]; onNew: (stage: Stage) => void; onMove: (id: string, stage: Stage) => void; onChoose: (video: Video) => void; compact?: boolean
}) {
  const [active, setActive] = useState('')
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 7 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  )
  function finish({ active, over }: DragEndEvent) {
    setActive('')
    const target = stages.find((stage) => stage.id === over?.id)
    const video = videos.find((item) => item.id === active.id)
    if (target && video && target.id !== video.stage) onMove(video.id, target.id)
  }
  const dragged = videos.find((video) => video.id === active)
  return <section className="board-section" aria-label="Quadro Kanban">
    <div className="section-heading board-heading">
      <div><h2>Produção de vídeos</h2><p>{videos.length} {videos.length === 1 ? 'vídeo no quadro' : 'vídeos no quadro'}</p></div>
      {compact && <Link to="producao" className="btn btn-secondary board-full-link">Ver quadro</Link>}
    </div>
    <DndContext id="studio-kanban" sensors={sensors} collisionDetection={(args) => {
      const matches = pointerWithin(args)
      return matches.length ? matches : rectIntersection(args)
    }} onDragStart={(event) => setActive(String(event.active.id))} onDragCancel={() => setActive('')} onDragEnd={finish}>
      <div className="board-lanes">
        {stages.map((stage) => <Column key={stage.id} stage={stage} videos={videos.filter((video) => video.stage === stage.id)} onNew={onNew} onChoose={onChoose} />)}
      </div>
      <DragOverlay dropAnimation={null}>{dragged && <div className="drag-preview"><VideoCard video={dragged} /></div>}</DragOverlay>
    </DndContext>
  </section>
}

function Column({ stage, videos, onNew, onChoose }: {
  stage: typeof stages[number]; videos: Video[]; onNew: (stage: Stage) => void; onChoose: (video: Video) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id })
  const strip = useRef<HTMLDivElement>(null)
  const [scroll, setScroll] = useState({ previous: false, next: false })

  function measure(cards: HTMLDivElement) {
    const previous = cards.scrollLeft > 1
    const next = cards.scrollWidth - cards.scrollLeft - cards.clientWidth > 1
    setScroll((current) => current.previous === previous && current.next === next ? current : { previous, next })
  }

  useEffect(() => {
    const cards = strip.current
    if (!cards) return
    measure(cards)
    const resize = new ResizeObserver(() => measure(cards))
    resize.observe(cards)
    return () => resize.disconnect()
  }, [videos.length])

  function slide(direction: number) {
    const cards = strip.current
    if (cards) cards.scrollBy({ left: direction * cards.clientWidth, behavior: 'smooth' })
  }

  return <section ref={setNodeRef} className={'board-column' + (isOver ? ' drop-over' : '')} aria-label={stage.label}>
    <div className="column-heading"><div className={stage.tone}><i className="stage-dot" /><h3>{stage.label}</h3><span className="column-count">{videos.length}</span></div>
      <div className="column-actions">
        {(scroll.previous || scroll.next) && <div className="column-arrows">
          <IconButton icon={ChevronLeft} label={'Cartões anteriores em ' + stage.label} disabled={!scroll.previous} onClick={() => slide(-1)} />
          <IconButton icon={ChevronRight} label={'Próximos cartões em ' + stage.label} disabled={!scroll.next} onClick={() => slide(1)} />
        </div>}
        <IconButton icon={Plus} label={'Adicionar em ' + stage.label} onClick={() => onNew(stage.id)} />
      </div>
    </div>
    {videos.length > 0 ? <div ref={strip} className="column-cards" role="group" aria-label={'Cartões de ' + stage.label}
      tabIndex={scroll.previous || scroll.next ? 0 : undefined} onScroll={(event) => measure(event.currentTarget)}>
      {videos.map((video) => <DraggableCard key={video.id} video={video} onChoose={onChoose} />)}
    </div> : <div className="column-empty">Nenhum vídeo nesta etapa.</div>}
  </section>
}

function DraggableCard({ video, onChoose }: { video: Video; onChoose: (video: Video) => void }) {
  const { setNodeRef, setActivatorNodeRef, listeners, attributes, isDragging } = useDraggable({ id: video.id })
  return <div ref={setNodeRef} className={isDragging ? 'dragging' : ''}>
    <VideoCard video={video} onChoose={onChoose} handle={
      <button type="button" ref={setActivatorNodeRef} className="drag-handle" {...attributes} {...listeners} aria-label={'Arrastar ' + video.title} title="Arrastar para outra etapa"><Icon icon={GripVertical} size={16} /></button>
    } />
  </div>
}

export function VideoCard({ video, onChoose, handle }: { video: Video; onChoose?: (video: Video) => void; handle?: React.ReactNode }) {
  return <article className="video-card">
    <Link className="card-cover-link" to={'video/' + video.id} aria-label={'Abrir ' + video.title}><VideoCover video={video} /></Link>
    {handle}
    <div className="video-card-body">
      <div className="card-title-row"><Link to={'video/' + video.id} className="card-game">{video.game?.name || video.title}</Link>
        {onChoose && <IconButton icon={MoreHorizontal} label={'Alterar status de ' + video.title} onClick={() => onChoose(video)} />}
      </div>
      {video.game && <p className="card-description" title={video.title}>{video.title}</p>}
      <div className="card-meta"><DateText>{video.date ? shortDate(video.date) : 'Sem data'}</DateText><PriorityBadge value={video.priority} /></div>
      <VideoProgress video={video} />
    </div>
  </article>
}
