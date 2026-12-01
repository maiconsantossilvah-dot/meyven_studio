export const stages = [
  { id: 'ideias', label: 'Ideias', tone: 'gray' },
  { id: 'planejamento', label: 'Planejamento', tone: 'orange' },
  { id: 'producao', label: 'Produção', tone: 'blue' },
  { id: 'edicao', label: 'Edição', tone: 'purple' },
  { id: 'revisao', label: 'Revisão', tone: 'yellow' },
  { id: 'agendados', label: 'Agendados', tone: 'teal' },
  { id: 'publicados', label: 'Publicados', tone: 'green' },
] as const
export type Stage = typeof stages[number]['id']
export const priorities = { alta: 'Alta', media: 'Média', baixa: 'Baixa' } as const
export type Priority = keyof typeof priorities
export type Game = { id: number | null; name: string; image: string; year: string; source: 'RAWG' | 'Steam' | 'Manual' }
export type Task = { id: string; title: string; done: boolean; due: string }
export type Video = {
  id: string; title: string; game: Game | null; cover: string; concept: string; notes: string;
  references: string; priority: Priority; stage: Stage; date: string; start: string; review: string;
  script: string; thumbnail: string; description: string; youtube: string; tasks: Task[]; createdAt: number
}
export const eventTypes = {
  pesquisa: { label: 'Pesquisa', tone: 'yellow' },
  roteiro: { label: 'Roteiro', tone: 'purple' },
  gravacao: { label: 'Gravação', tone: 'blue' },
  edicao: { label: 'Edição', tone: 'orange' },
  publicacao: { label: 'Publicação', tone: 'green' },
  analise: { label: 'Análise de desempenho', tone: 'teal' },
} as const
export type EventType = keyof typeof eventTypes
export type StudioEvent = { id: string; title: string; kind: EventType; date: string; time: string; videoId: string; notes: string }
export type Note = { id: string; title: string; content: string; updatedAt: number }
export type Records = { videos: Video; events: StudioEvent; notes: Note }
export interface StudioData { videos: Video[]; events: StudioEvent[]; notes: Note[]; seeded: boolean }
export const emptyData: StudioData = { videos: [], events: [], notes: [], seeded: false }
export type SyncState = 'loading' | 'ready' | 'cached' | 'pending' | 'error'

export const defaultTasks = [
  'Definir conceito do vídeo', 'Escrever roteiro', 'Revisar roteiro', 'Gravar narração no Adobe Audition',
  'Tratar áudio', 'Capturar gameplay no OBS', 'Realizar cortes no Premiere Pro',
  'Adicionar memes e efeitos sonoros', 'Adicionar trilha sonora', 'Criar thumbnail',
  'Definir título e descrição', 'Revisar vídeo completo', 'Programar publicação', 'Analisar desempenho',
] as const
export const freshTasks = (): Task[] => defaultTasks.map((title) => ({ id: crypto.randomUUID(), title, done: false, due: '' }))
export const createVideo = (values: Partial<Video> & Pick<Video, 'title'>): Video => ({
  id: crypto.randomUUID(), game: null, cover: '', concept: '', notes: '', references: '',
  priority: 'media', stage: 'ideias', date: '', start: '', review: '', script: '',
  thumbnail: '', description: '', youtube: '', tasks: freshTasks(), createdAt: Date.now(), ...values,
})
export const stageInfo = (stage: Stage) => stages.find((item) => item.id === stage) ?? stages[0]
export const progress = (tasks: Task[]) => ({
  done: tasks.filter((task) => task.done).length,
  total: tasks.length,
  percent: tasks.length ? Math.round(100 * tasks.filter((task) => task.done).length / tasks.length) : 0,
})
export const coverOf = (video: Video) => video.cover || video.game?.image || ''

export const ZONE = 'America/Sao_Paulo'
const dateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
})
export const today = (now = new Date()) => dateKeyFormatter.format(now)
export const dateFromKey = (key: string) => new Date(key + 'T12:00:00Z')
export const shiftDay = (key: string, amount: number) => {
  const value = dateFromKey(key)
  value.setUTCDate(value.getUTCDate() + amount)
  return value.toISOString().slice(0, 10)
}
export const shiftMonth = (key: string, amount: number) => {
  const value = dateFromKey(key.slice(0, 7) + '-01')
  value.setUTCMonth(value.getUTCMonth() + amount)
  return value.toISOString().slice(0, 10)
}
export const startWeek = (key: string) => shiftDay(key, -((dateFromKey(key).getUTCDay() + 6) % 7))
export const monthDays = (key: string) => {
  const first = key.slice(0, 7) + '-01'
  const start = startWeek(first)
  const last = shiftDay(shiftMonth(first, 1), -1)
  const end = shiftDay(startWeek(last), 6)
  const result: string[] = []
  for (let day = start; day <= end; day = shiftDay(day, 1)) result.push(day)
  return result
}
export const formatDate = (key: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  key ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', ...options }).format(dateFromKey(key)) : 'Sem data'
export const shortDate = (key: string) => formatDate(key).replace(' de ', ' ').replace('.', '')
export const monthHeading = (key: string) => {
  const name = formatDate(key, { month: 'long', year: 'numeric' })
  return name.charAt(0).toUpperCase() + name.slice(1)
}
export const publicationEvents = (videos: Video[]): StudioEvent[] => videos.filter((video) => video.date).map((video) => ({
  id: 'publication-' + video.id, title: video.game?.name || video.title, kind: 'publicacao',
  date: video.date, time: '', videoId: video.id, notes: video.title,
}))
export const statsOf = (videos: Video[], now = today()) => ({
  planned: videos.filter((video) => ['planejamento', 'agendados'].includes(video.stage)).length,
  active: videos.filter((video) => ['producao', 'edicao', 'revisao'].includes(video.stage)).length,
  published: videos.filter((video) => video.stage === 'publicados').length,
  pending: videos.filter((video) => video.stage !== 'publicados').flatMap((video) => video.tasks).filter((task) => !task.done).length,
  next: videos.filter((video) => video.stage !== 'publicados' && video.date >= now).sort((a, b) => a.date.localeCompare(b.date))[0],
})
export const dueTasks = (videos: Video[]) => videos.filter((video) => video.stage !== 'publicados').flatMap((video) =>
  video.tasks.filter((task) => !task.done && task.due).map((task) => ({ video, task })),
).sort((a, b) => a.task.due.localeCompare(b.task.due))

export function googleCalendarUrl(event: StudioEvent) {
  const compact = (day: string) => day.replaceAll('-', '')
  const start = compact(event.date)
  let dates = start + '/' + compact(shiftDay(event.date, 1))
  if (event.time) {
    const local = new Date(event.date + 'T' + event.time + ':00Z')
    const end = new Date(local.valueOf() + 60 * 60_000).toISOString().slice(0, 16).replace(/[-:]/g, '') + '00'
    dates = start + 'T' + event.time.replace(':', '') + '00/' + end
  }
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({
    action: 'TEMPLATE', text: event.title, details: event.notes, dates, ctz: ZONE,
  })
}

export function safeUrl(value: string) {
  try {
    const url = new URL(value)
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}

const steam = (name: string, year: string, app: number, file: string, cacheKey: string): Game => ({
  id: null, name, year, image: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/' + app + '/' + file + '?t=' + cacheKey, source: 'Steam',
})
export const sampleGames = [
  steam('Dead Cells', '2018', 588650, 'header.jpg', '1779086887'),
  steam('ARK', '2017', 346110, 'header.jpg', '1793226330'),
  steam('Terraria', '2011', 105600, 'header.jpg', '1792530636'),
  steam('Forager', '2019', 751780, 'header.jpg', '1794346279'),
  steam('Stardew Valley', '2016', 413150, 'header.jpg', '1786554168'),
]
export const sampleCover = (game: Game | null) => {
  if (game?.source !== 'Steam') return ''
  const index = sampleGames.findIndex((item) => item.image === game.image)
  return index < 0 ? '' : import.meta.env.BASE_URL + 'covers/' + ['dead-cells', 'ark', 'terraria', 'forager', 'stardew-valley'][index] + '.jpg'
}
export function makeSamples(demo = false): Video[] {
  return sampleGames.map((game, index) => {
    const video = createVideo({
      id: ['sample-dead-cells', 'sample-ark', 'sample-terraria', 'sample-forager', 'sample-stardew-valley'][index],
      game, stage: index === 4 ? 'producao' : index === 3 ? 'planejamento' : 'ideias',
      title: ['Por que Dead Cells é tão viciante?', 'Primeiros passos em ARK', 'Terraria é muito mais que um Minecraft 2D', 'O ciclo perfeito de Forager', 'Stardew Valley cura, e eu posso provar'][index],
      date: ['2026-12-17', '', '', '2026-12-10', '2026-12-03'][index],
      priority: index === 4 || index === 0 ? 'alta' : index === 1 ? 'baixa' : 'media', createdAt: Date.now() + index,
    })
    if (!demo) return video
    const dueDates = index === 4 ? { 3: shiftDay(today(), -1), 5: today() } : index === 3 ? { 0: shiftDay(today(), 1) } : {}
    video.tasks = video.tasks.map((task, taskIndex) => ({
      ...task, done: index === 4 && taskIndex < 3,
      due: (dueDates as Record<number, string>)[taskIndex] ?? '',
    }))
    return video
  })
}
