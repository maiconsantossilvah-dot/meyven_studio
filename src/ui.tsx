import { CalendarDays, Check, ChevronDown, Clapperboard, Gamepad2, LoaderCircle, Plus, X } from 'lucide-react'
import { createContext, useContext, useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { coverOf, priorities, progress, safeUrl, sampleCover, stageInfo, stages, type Game, type Priority, type Stage, type Video } from './model'

export const Icon = ({ icon: Glyph, size = 18, ...props }: { icon: typeof Plus; size?: number; className?: string }) =>
  <Glyph size={size} strokeWidth={1.8} aria-hidden="true" {...props} />

export function Button({ className = '', variant = 'secondary', ...props }: ComponentProps<'button'> & { variant?: 'primary' | 'secondary' | 'quiet' | 'danger' }) {
  return <button type="button" className={'btn btn-' + variant + ' ' + className} {...props} />
}

export function IconButton({ label, icon, ...props }: ComponentProps<'button'> & { label: string; icon: typeof Plus }) {
  return <button type="button" className="icon-button" title={label} aria-label={label} {...props}><Icon icon={icon} size={17} /></button>
}

export const Link = ({ to, ...props }: Omit<ComponentProps<'a'>, 'href'> & { to: string }) =>
  <a href={'#/' + to} {...props} />

export function PageHeading({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return <div className="page-heading"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{actions && <div className="page-actions">{actions}</div>}</div>
}

export function Empty({ title, text, action, icon = Clapperboard }: { title: string; text: string; action?: ReactNode; icon?: typeof Plus }) {
  return <div className="empty"><div className="empty-icon"><Icon icon={icon} size={22} /></div><strong>{title}</strong><p>{text}</p>{action}</div>
}

export function Spinner({ text = 'Carregando…' }: { text?: string }) {
  return <div className="loading" role="status"><Icon icon={LoaderCircle} className="spin" />{text}</div>
}

const FieldLabel = createContext<string | undefined>(undefined)

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  const id = useId()
  return <label className="field"><span id={id}>{label}</span><FieldLabel.Provider value={id}>{children}</FieldLabel.Provider>{hint && <small>{hint}</small>}</label>
}

export function Select({ children, ...props }: ComponentProps<'select'>) {
  const label = useContext(FieldLabel)
  return <span className="select"><select aria-labelledby={label} {...props}>{children}</select><Icon icon={ChevronDown} size={15} /></span>
}

export const StageSelect = (props: ComponentProps<'select'>) => <Select {...props}>{stages.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</Select>
export const PrioritySelect = (props: ComponentProps<'select'>) => <Select {...props}>{Object.entries(priorities).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Select>
export const StageBadge = ({ stage }: { stage: Stage }) => <span className={'pill ' + stageInfo(stage).tone}><i />{stageInfo(stage).label}</span>
export const PriorityBadge = ({ value }: { value: Priority }) => <span className={'pill priority-' + value}><i />{priorities[value]}</span>

export function Cover({ game, url = '', className = '' }: { game: Game | null; url?: string; className?: string }) {
  const [failed, setFailed] = useState('')
  const src = safeUrl(url) || sampleCover(game) || safeUrl(game?.image || '')
  return <div className={'cover ' + className}>{src && src !== failed
    ? <img src={src} alt={game ? 'Capa de ' + game.name : 'Capa do vídeo'} loading="lazy" decoding="async" onError={() => setFailed(src)} />
    : <Icon icon={Gamepad2} size={34} />}</div>
}

export function VideoCover({ video, className }: { video: Video; className?: string }) {
  return <Cover game={video.game} url={video.cover || (video.game?.source !== 'Steam' ? coverOf(video) : '')} className={className} />
}

export function ProgressBar({ value, className = '' }: { value: number; className?: string }) {
  return <div className={'progress ' + className} role="progressbar" aria-label="Progresso da produção" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><span style={{ width: value + '%' }} /></div>
}

export function VideoProgress({ video }: { video: Video }) {
  const { done, total, percent } = progress(video.tasks)
  return <div className="card-progress"><ProgressBar value={percent} /><div><span>{done}/{total} tarefas</span><strong>{percent}%</strong></div></div>
}

export function Modal({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => { dialog?.close() }
  }, [])
  return <dialog ref={ref} aria-label={title} className="modal" onCancel={(event) => { event.preventDefault(); onClose() }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <div className="modal-inner"><div className="modal-header">
      <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      <IconButton icon={X} label="Fechar" onClick={onClose} />
    </div>{children}</div>
  </dialog>
}

export const DateText = ({ children }: { children: ReactNode }) => <span className="date-text"><Icon icon={CalendarDays} size={14} />{children}</span>
export const LocalSaved = () => <span className="save-state green"><Icon icon={Check} size={15} />Salvo neste dispositivo</span>
