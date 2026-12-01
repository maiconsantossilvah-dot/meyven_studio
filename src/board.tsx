import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { ChevronLeft, ChevronRight, GripVertical, MoreHorizontal, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { shortDate, stages, type Stage, type Video } from './model'
import { Button, DateText, Icon, IconButton, Link, PriorityBadge, VideoCover, VideoProgress } from './ui'

export function Board({ videos, onNew, onMove, onChoose, compact = false }: {
  videos: Video[]; onNew: (stage: Stage) => void; onMove: (id: string, stage: Stage) => void; onChoose: (video: Video) => void; compact?: boolean
}) {
  const [active, setActive] = useState('')
  const scroller = useRef<HTMLDivElement>(null)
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
  return <section className={'board-section ' + (compact ? 'board-compact' : '')} aria-label="Quadro Kanban">
    <div className="section-heading board-heading">
      <div><h2>Produção de vídeos</h2><p>{videos.length} {videos.length === 1 ? 'vídeo no quadro' : 'vídeos no quadro'}</p></div>
      <div className="heading-actions">
        {compact && <Link to="producao" className="btn btn-secondary board-full-link">Ver quadro</Link>}
        <div className="board-arrows">
          <IconButton icon={ChevronLeft} label="Colunas anteriores" onClick={() => scroller.current?.scrollBy({ left: -260, behavior: 'smooth' })} />
          <IconButton icon={ChevronRight} label="Próximas colunas" onClick={() => scroller.current?.scrollBy({ left: 260, behavior: 'smooth' })} />
        </div>
      </div>
    </div>
    <DndContext id="studio-kanban" sensors={sensors} onDragStart={(event) => setActive(String(event.active.id))} onDragCancel={() => setActive('')} onDragEnd={finish}>
      <div className="board-scroll" ref={scroller} tabIndex={0} aria-label="Colunas de produção">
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
  return <section ref={setNodeRef} className={'board-column ' + (isOver ? 'drop-over' : '')} aria-label={stage.label}>
    <div className="column-heading"><div className={stage.tone}><i className="stage-dot" /><h3>{stage.label}</h3><span className="column-count">{videos.length}</span></div>
      <IconButton icon={Plus} label={'Adicionar em ' + stage.label} onClick={() => onNew(stage.id)} />
    </div>
    <div className="column-cards">
      {videos.map((video) => <DraggableCard key={video.id} video={video} onChoose={onChoose} />)}
      {videos.length === 0 && <div className="column-empty">Nenhum vídeo nesta etapa.</div>}
      <Button variant="quiet" className="add-to-column" onClick={() => onNew(stage.id)}><Icon icon={Plus} size={15} /> Adicionar vídeo</Button>
    </div>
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
