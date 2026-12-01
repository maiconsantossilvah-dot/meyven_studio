import { describe, expect, it, vi } from 'vitest'
import { createHandler, type Env } from '../worker/src/index'

const origin = 'https://meyven.example'
const rate = (success = true) => ({ limit: vi.fn(async () => ({ success })) })
const config = (patch?: Partial<Env>): Env => ({
  ALLOWED_ORIGINS: origin, FIREBASE_PROJECT_ID: 'test-project', OWNER_UID: 'owner', RAWG_API_KEY: 'private-test-value',
  LIMIT_IP: rate(), LIMIT_OWNER: rate(), ...patch,
})
const context = { waitUntil() {} }
const query = (path = '?q=Stardew+Valley', headers: Record<string, string> = {}, method = 'GET') =>
  new Request('https://worker.example/games' + path, { method, headers: { Origin: origin, Authorization: 'Bearer valid.test.token', ...headers } })

describe('proxy RAWG', () => {
  it('restringe origem, valida consultas e responde ao preflight', async () => {
    const verify = vi.fn(async () => 'owner')
    const handler = createHandler(verify)
    expect((await handler(query('', { Origin: 'https://evil.example' }), config(), context)).status).toBe(403)
    expect((await handler(query('?q=ABC&q=Zelda'), config(), context)).status).toBe(400)
    expect((await handler(query('?q=%01zelda'), config(), context)).status).toBe(400)
    expect((await handler(query('', {}, 'POST'), config(), context)).status).toBe(405)
    const preflight = await handler(query('', {}, 'OPTIONS'), config(), context)
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get('Access-Control-Allow-Origin')).toBe(origin)
    expect(verify).not.toHaveBeenCalled()
  })

  it('nega sessões inexistentes, inválidas ou de outro UID', async () => {
    const valid = createHandler(async () => 'not-owner')
    const invalid = createHandler(async () => { throw new Error('Invalid signature') })
    expect((await valid(query(undefined, { Authorization: '' }), config(), context)).status).toBe(401)
    expect((await invalid(query(), config(), context)).status).toBe(401)
    expect((await valid(query(), config(), context)).status).toBe(403)
  })

  it('aplica os limites de IP e UID antes de consultar o catálogo', async () => {
    const upstream = vi.fn<typeof fetch>()
    const handler = createHandler(async () => 'owner', upstream)
    expect((await handler(query(), config({ LIMIT_IP: rate(false) }), context)).status).toBe(429)
    const response = await handler(query(), config({ LIMIT_OWNER: rate(false) }), context)
    expect(response.status).toBe(429)
    expect(response.headers.get('Retry-After')).toBe('60')
    expect(upstream).not.toHaveBeenCalled()
  })

  it('retorna apenas metadados aprovados e mantém a chave na chamada interna', async () => {
    const verify = vi.fn(async () => 'owner')
    const upstream = vi.fn<typeof fetch>(async () => Response.json({ results: [
      { id: 1, name: 'Stardew Valley', released: '2016-02-26', background_image: 'https://media.rawg.io/media/game.jpg' },
      { id: 2, name: 'Outro jogo', background_image: 'https://invalid.example/external.jpg' },
    ] }))
    const handler = createHandler(verify, upstream)
    const response = await handler(query(), config(), context)
    expect(verify).toHaveBeenCalledWith('valid.test.token', 'test-project')
    const url = new URL(String(upstream.mock.calls[0][0]))
    expect(url.hostname).toBe('api.rawg.io')
    expect(url.searchParams.get('key')).toBe('private-test-value')
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
    expect(await response.json()).toEqual({ games: [
      { id: 1, name: 'Stardew Valley', year: '2016', image: 'https://media.rawg.io/media/game.jpg', source: 'RAWG' },
      { id: 2, name: 'Outro jogo', year: '', image: '', source: 'RAWG' },
    ] })
  })

  it('traduz falha da API externa sem revelar o retorno do provedor', async () => {
    const handler = createHandler(async () => 'owner', async () => new Response('internal detail', { status: 500 }))
    const response = await handler(query(), config(), context)
    expect(response.status).toBe(502)
    expect(await response.text()).not.toContain('internal detail')
  })
})
