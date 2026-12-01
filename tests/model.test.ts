import { describe, expect, it } from 'vitest'
import { createVideo, defaultTasks, dueTasks, googleCalendarUrl, makeSamples, monthDays, progress, safeUrl, statsOf, today } from '../src/model'

describe('planejamento editorial', () => {
  it('calcula indicadores, próxima publicação e progresso pelos registros', () => {
    const videos = makeSamples()
    videos[3].tasks[0].done = true
    videos[3].tasks[1].due = '2026-12-01'
    expect(statsOf(videos, '2026-12-01')).toMatchObject({ planned: 1, active: 1, published: 0, pending: 69, next: { title: 'Stardew Valley cura, e eu posso provar' } })
    expect(progress(videos[3].tasks)).toEqual({ done: 1, total: 14, percent: 7 })
    expect(progress([])).toEqual({ done: 0, total: 0, percent: 0 })
    expect(dueTasks(videos)[0].task.title).toBe('Escrever roteiro')
    videos[3].stage = 'publicados'
    expect(dueTasks(videos)).toEqual([])
  })

  it('cria ideias sem jogo, com o checklist completo e identificadores únicos', () => {
    const video = createVideo({ title: 'Teste' })
    expect(video.game).toBeNull()
    expect(video.tasks.map((task) => task.title)).toEqual(defaultTasks)
    expect(new Set(video.tasks.map((task) => task.id)).size).toBe(defaultTasks.length)
    expect(makeSamples().map((sample) => sample.id)).toEqual(makeSamples().map((sample) => sample.id))
  })

  it('trata a virada do dia em São Paulo e a semana iniciada na segunda', () => {
    expect(today(new Date('2026-12-02T02:59:00Z'))).toBe('2026-12-01')
    expect(today(new Date('2026-12-02T03:00:00Z'))).toBe('2026-12-02')
    expect(monthDays('2026-12-01').at(0)).toBe('2026-11-30')
    expect(monthDays('2026-12-01').at(-1)).toBe('2027-01-03')
  })

  it('exporta horários, inclusive quando cruzam meia-noite', () => {
    const event = { id: '1', title: 'Publicar vídeo', kind: 'publicacao' as const, date: '2026-12-03', time: '23:30', videoId: '', notes: '' }
    const timed = new URL(googleCalendarUrl(event)).searchParams
    expect(timed.get('dates')).toBe('20261203T233000/20261204T003000')
    expect(timed.get('ctz')).toBe('America/Sao_Paulo')
    expect(new URL(googleCalendarUrl({ ...event, time: '' })).searchParams.get('dates')).toBe('20261203/20261204')
    expect(safeUrl('javascript:alert(1)')).toBe('')
    expect(safeUrl('https://secret@exemplo.test/capa.png')).toBe('')
  })
})
