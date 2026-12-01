import { createRemoteJWKSet, jwtVerify } from 'jose'

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'))

type RateLimiter = { limit(options: { key: string }): Promise<{ success: boolean }> }
export type Env = {
  ALLOWED_ORIGINS: string; FIREBASE_PROJECT_ID: string; OWNER_UID: string;
  RAWG_API_KEY: string; LIMIT_IP: RateLimiter; LIMIT_OWNER: RateLimiter
}
type RuntimeContext = { waitUntil(promise: Promise<unknown>): void }
type Verify = (token: string, project: string) => Promise<string>
type SharedCache = { match(key: Request): Promise<Response | undefined>; put(key: Request, data: Response): Promise<void> }
type RawGame = { id?: unknown; name?: unknown; background_image?: unknown; released?: unknown }

async function verifyFirebase(token: string, project: string) {
  const { payload } = await jwtVerify(token, googleKeys, {
    algorithms: ['RS256'], issuer: 'https://securetoken.google.com/' + project, audience: project,
    requiredClaims: ['sub', 'exp', 'iat', 'auth_time'], clockTolerance: 5,
  })
  const now = Math.floor(Date.now() / 1000)
  if (!payload.sub || payload.sub.length > 128 || typeof payload.iat !== 'number' || payload.iat > now + 5 ||
      typeof payload.auth_time !== 'number' || payload.auth_time > now + 5) throw new Error('Invalid identity.')
  return payload.sub
}

function rawgImage(value: unknown) {
  if (typeof value !== 'string' || value.length > 1800) return ''
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname === 'media.rawg.io' && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}

export const normalizeQuery = (value: string) => value.trim().normalize('NFKC').replace(/\s+/g, ' ')

export function createHandler(verify: Verify = verifyFirebase, upstream: typeof fetch = fetch) {
  return async (request: Request, env: Env, context: RuntimeContext) => {
    const origin = request.headers.get('Origin') || ''
    const allowed = origin !== '' && env.ALLOWED_ORIGINS.split(',').map((item) => item.trim()).includes(origin)
    const headers = new Headers({ 'Cache-Control': 'private, no-store', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff' })
    if (allowed) headers.set('Access-Control-Allow-Origin', origin)
    const json = (data: object, status = 200) => Response.json(data, { status, headers })
    if (!allowed) return json({ error: 'Origem não autorizada.' }, 403)
    const url = new URL(request.url)
    if (url.pathname !== '/games') return json({ error: 'Rota inválida.' }, 404)
    if (request.method === 'OPTIONS') {
      headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS')
      headers.set('Access-Control-Allow-Headers', 'Authorization')
      headers.set('Access-Control-Max-Age', '600')
      return new Response(null, { status: 204, headers })
    }
    if (request.method !== 'GET') { headers.set('Allow', 'GET, OPTIONS'); return json({ error: 'Método inválido.' }, 405) }
    const requested = url.searchParams.getAll('q')
    const source = requested[0] || ''
    const query = normalizeQuery(source)
    if (requested.length !== 1 || [...url.searchParams].length !== 1 || query.length < 2 || query.length > 100 ||
        /[\u0000-\u001f\u007f-\u009f\ufffd]/u.test(source) || !/[\p{L}\p{N}]/u.test(query)) {
      return json({ error: 'Informe um nome de jogo com 2 a 100 caracteres.' }, 400)
    }
    if (!env.RAWG_API_KEY || !env.FIREBASE_PROJECT_ID || !env.OWNER_UID) return json({ error: 'Busca indisponível.' }, 503)
    const throttled = () => { headers.set('Retry-After', '60'); return json({ error: 'Limite temporário de pesquisa.' }, 429) }
    try {
      if (!(await env.LIMIT_IP.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' })).success) return throttled()
      const auth = request.headers.get('Authorization') || ''
      if (!/^Bearer [\w.-]+$/.test(auth) || auth.length > 5000) return json({ error: 'Sessão exigida.' }, 401)
      let uid: string
      try { uid = await verify(auth.slice(7), env.FIREBASE_PROJECT_ID) }
      catch { return json({ error: 'Sessão inválida.' }, 401) }
      if (uid !== env.OWNER_UID) return json({ error: 'Conta não autorizada.' }, 403)
      if (!(await env.LIMIT_OWNER.limit({ key: uid })).success) return throttled()

      const shared = (globalThis.caches as unknown as { default?: SharedCache } | undefined)?.default
      const keyUrl = new URL('/__meyven_rawg_cache/v1', url)
      keyUrl.searchParams.set('q', query.toLowerCase())
      const key = new Request(keyUrl)
      const cached = await shared?.match(key).catch(() => undefined)
      if (cached) return json(await cached.json() as object)

      const rawg = new URL('https://api.rawg.io/api/games')
      rawg.search = new URLSearchParams({ key: env.RAWG_API_KEY, search: query, page_size: '7' }).toString()
      const response = await upstream(rawg, { signal: AbortSignal.timeout(7000), redirect: 'error', headers: { Accept: 'application/json' } })
      if (!response.ok) return json({ error: 'Catálogo temporariamente indisponível.' }, 502)
      const body = await response.json() as { results?: RawGame[] }
      if (!Array.isArray(body.results)) return json({ error: 'Resposta inválida do catálogo.' }, 502)
      const result = {
        games: body.results.slice(0, 7).flatMap((game) => Number.isSafeInteger(game.id) && typeof game.name === 'string' && game.name.trim()
          ? [{ id: game.id, name: game.name.trim().slice(0, 300), image: rawgImage(game.background_image),
            year: typeof game.released === 'string' && /^\d{4}-/.test(game.released) ? game.released.slice(0, 4) : '', source: 'RAWG' }]
          : []),
      }
      if (shared) context.waitUntil(shared.put(key, Response.json(result, { headers: { 'Cache-Control': 'public, max-age=21600' } })).catch(() => undefined))
      return json(result)
    } catch { return json({ error: 'Catálogo temporariamente indisponível.' }, 502) }
  }
}

export default { fetch: createHandler() }
