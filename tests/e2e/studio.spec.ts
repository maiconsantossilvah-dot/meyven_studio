import { expect, test } from '@playwright/test'

test('busca uma capa, cria um vídeo, salva roteiro e checklist e mantém os dados', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await page.getByRole('button', { name: 'Nova ideia' }).click()
  const form = page.getByRole('dialog', { name: 'Nova ideia de vídeo' })
  await form.getByRole('searchbox').fill('Terraria')
  await form.getByRole('button', { name: /Terraria.*2011/ }).click()
  await expect(form.getByText('Jogo encontrado')).toBeVisible()
  await form.getByLabel('Título provisório').fill('Terraria e a exploração')
  await form.getByLabel('Anotações').fill('Testar as primeiras horas.')
  await form.getByLabel('Publicação prevista').fill('2026-12-15')
  await form.getByRole('button', { name: 'Criar ideia' }).click()
  await expect(page.getByRole('heading', { name: 'Terraria e a exploração' })).toBeVisible()
  await expect(page.getByLabel('Nome do jogo')).toHaveValue('Terraria')
  await expect(page.getByLabel('Publicação prevista')).toHaveValue('2026-12-15')
  await page.getByLabel('Publicação prevista').fill('2026-12-16')
  await page.getByLabel('Status', { exact: true }).selectOption('producao')
  const tabs = page.getByRole('navigation', { name: 'Seções do vídeo' })
  await tabs.getByRole('link', { name: 'Roteiro', exact: true }).click()
  await page.getByRole('textbox', { name: 'Roteiro do vídeo' }).fill('Abertura: preparar a primeira expedição.')
  await tabs.getByRole('link', { name: 'Checklist', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Concluir Definir conceito do vídeo' }).check()
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '7')
  await page.getByRole('textbox', { name: 'Nova tarefa' }).fill('Revisar a introdução')
  await page.getByRole('button', { name: 'Adicionar tarefa' }).click()
  await page.getByRole('button', { name: 'Subir Revisar a introdução' }).click()
  await page.getByRole('textbox', { name: 'Editar tarefa 14', exact: true }).fill('Revisar a abertura')
  await page.getByRole('heading', { name: 'Checklist de produção' }).click()
  await expect(page.getByRole('checkbox', { name: 'Concluir Revisar a abertura' })).toBeVisible()
  await expect(page.getByText('Salvo neste dispositivo')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'Concluir Definir conceito do vídeo' })).toBeChecked()
  await expect(page.getByRole('textbox', { name: 'Editar tarefa 14', exact: true })).toHaveValue('Revisar a abertura')
  await page.getByRole('button', { name: 'Excluir tarefa Revisar a abertura' }).click()
  await expect(page.getByRole('checkbox', { name: 'Concluir Revisar a abertura' })).toHaveCount(0)
  await tabs.getByRole('link', { name: 'Roteiro', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Roteiro do vídeo' })).toHaveValue('Abertura: preparar a primeira expedição.')
  await tabs.getByRole('link', { name: 'Visão geral', exact: true }).click()
  await expect(page.getByLabel('Publicação prevista')).toHaveValue('2026-12-16')
  await expect(page.getByLabel('Status', { exact: true })).toHaveValue('producao')
})

test('adiciona evento, alterna as três visões e gera o link do Google Agenda', async ({ page }) => {
  await page.goto('./#/calendario')
  await page.getByRole('button', { name: 'Novo evento' }).click()
  const form = page.getByRole('dialog', { name: 'Novo evento' })
  await form.getByLabel('Nome do evento').fill('Sessão de edição')
  await form.getByLabel('Tipo').selectOption('edicao')
  const day = await form.getByLabel('Data', { exact: true }).inputValue()
  await form.getByLabel('Hora', { exact: true }).fill('15:00')
  await form.getByRole('button', { name: 'Salvar evento' }).click()
  await expect(page.getByRole('button', { name: /Sessão de edição/ })).toBeVisible()
  await page.getByRole('button', { name: 'Semana', exact: true }).click()
  await expect(page.getByRole('button', { name: /Sessão de edição/ })).toBeVisible()
  await page.getByRole('button', { name: 'Agenda', exact: true }).click()
  const href = await page.getByRole('link', { name: 'Google Agenda: Sessão de edição' }).getAttribute('href')
  expect(new URL(href!).searchParams.get('dates')).toContain(day.replaceAll('-', '') + 'T150000')
  await page.getByRole('button', { name: /Sessão de edição/ }).click()
  const edit = page.getByRole('dialog', { name: 'Editar evento' })
  await edit.getByRole('button', { name: 'Excluir', exact: true }).click()
  await edit.getByRole('button', { name: 'Confirmar exclusão' }).click()
  await expect(page.getByRole('button', { name: /Sessão de edição/ })).toHaveCount(0)
})

test('mantém exemplos únicos, limita a largura da página e permite mover cartões manualmente', async ({ page, isMobile }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  const nav = page.getByRole('navigation', { name: isMobile ? 'Navegação móvel' : 'Navegação principal' })
  await expect(nav).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth))
  const board = page.getByRole('region', { name: 'Quadro Kanban' })
  await expect(board.locator('.video-card')).toHaveCount(5)
  await expect(board.getByRole('img', { name: 'Capa de Dead Cells' })).toBeVisible()
  await board.getByRole('button', { name: 'Alterar status de Por que Dead Cells é tão viciante?' }).click()
  await page.getByLabel('Etapa de produção').selectOption('publicados')
  await page.getByRole('button', { name: 'Mover vídeo' }).click()
  await expect(board.getByRole('region', { name: 'Publicados', exact: true }).getByText('Dead Cells', { exact: true })).toHaveCount(1)
  await page.reload()
  await expect(board.locator('.video-card')).toHaveCount(5)
  await page.goto('./#/publicados')
  await expect(page.getByRole('heading', { name: 'Vídeos publicados' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Dead Cells', exact: true })).toBeVisible()
})

test('mostra cartões inteiros lado a lado e rola apenas a etapa', async ({ page, isMobile, context }) => {
  await page.setViewportSize(isMobile ? { width: 383, height: 820 } : { width: 1030, height: 920 })
  await page.goto('./')
  const ideas = page.getByRole('region', { name: 'Ideias', exact: true })
  const planning = page.getByRole('region', { name: 'Planejamento', exact: true })
  const strip = ideas.getByRole('group', { name: 'Cartões de Ideias' })
  await expect(strip.getByRole('article')).toHaveCount(3)
  const initial = await strip.evaluate((element) => {
    const viewport = element.getBoundingClientRect()
    const cards = [...element.querySelectorAll('article')].map((card) => card.getBoundingClientRect())
    return {
      sameRow: Math.abs(cards[0].top - cards[1].top) < 1,
      bothFit: cards.slice(0, 2).every((card) => card.left >= viewport.left - 1 && card.right <= viewport.right + 1),
      contained: document.documentElement.scrollWidth <= window.innerWidth,
    }
  })
  expect(initial).toEqual({ sameRow: true, bothFit: true, contained: true })
  expect((await planning.boundingBox())!.y).toBeGreaterThan((await ideas.boundingBox())!.y)

  if (isMobile) {
    await strip.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    const row = (await strip.boundingBox())!
    const cdp = await context.newCDPSession(page)
    const y = row.y + row.height / 2
    const start = row.x + row.width - 28
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: start, y }] })
    for (let step = 1; step <= 10; step++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start - row.width * step / 15, y }] })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } else {
    await ideas.getByRole('button', { name: 'Próximos cartões em Ideias' }).click()
  }
  await expect.poll(() => strip.evaluate((element) => {
    const cards = element.querySelectorAll('article')
    const last = cards[cards.length - 1].getBoundingClientRect()
    const viewport = element.getBoundingClientRect()
    return last.left >= viewport.left - 1 && last.right <= viewport.right + 1
  })).toBe(true)
  await ideas.getByRole('button', { name: 'Cartões anteriores em Ideias' }).click()
  await expect.poll(() => strip.evaluate((element) => element.scrollLeft)).toBe(0)
})

test('arrasta um cartão entre etapas com mouse ou toque', async ({ page, isMobile, context }) => {
  await page.goto('./#/producao')
  const handle = page.getByRole('button', { name: 'Arrastar Por que Dead Cells é tão viciante?' })
  await expect(handle).toBeVisible()
  const start = (await handle.boundingBox())!
  const end = (await page.getByRole('region', { name: 'Planejamento', exact: true }).boundingBox())!
  const x = start.x + start.width / 2
  const y = start.y + start.height / 2
  const targetY = end.y + Math.min(60, end.height / 3)
  if (isMobile) {
    const cdp = await context.newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await expect(page.locator('.drag-preview')).toBeVisible()
    for (let step = 1; step <= 8; step++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + (targetY - y) * step / 8 }] })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } else {
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, targetY, { steps: 12 })
    await page.mouse.up()
  }
  await expect(page.getByRole('region', { name: 'Planejamento', exact: true }).getByText('Dead Cells', { exact: true })).toBeVisible()
})

test('salva e remove uma anotação independente em uma rota direta', async ({ page }) => {
  await page.goto('./#/anotacoes')
  await expect(page.getByRole('heading', { name: 'Anotações' })).toBeVisible()
  await page.getByRole('button', { name: 'Nova anotação' }).first().click()
  await page.getByRole('textbox', { name: 'Título da anotação' }).fill('Notas de gravação')
  await page.getByRole('textbox', { name: 'Conteúdo' }).fill('Capturar gameplay antes da narração.')
  await page.getByRole('button', { name: 'Notas de gravação' }).click()
  await expect(page.getByRole('textbox', { name: 'Conteúdo' })).toHaveValue('Capturar gameplay antes da narração.')
  await expect(page.getByText('Salvo neste dispositivo')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Conteúdo' })).toHaveValue('Capturar gameplay antes da narração.')
  await page.getByRole('button', { name: 'Excluir anotação', exact: true }).click()
  await page.getByRole('dialog', { name: 'Excluir anotação?' }).getByRole('button', { name: 'Excluir anotação', exact: true }).click()
  await expect(page.getByText('Nenhuma anotação')).toBeVisible()
})

test('reabre como PWA offline e preserva conteúdo local', async ({ page, context }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (navigator.serviceWorker.controller) return
    await new Promise<void>((resolve) => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }))
  })
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.getByText(/Sem conexão/)).toBeVisible()
  await page.getByRole('button', { name: 'Nova ideia' }).click()
  await page.getByLabel('Título provisório').fill('Ideia offline')
  await page.getByRole('button', { name: 'Criar ideia' }).click()
  await expect(page.getByRole('heading', { name: 'Ideia offline' })).toBeVisible()
  await expect(page.getByText('Salvo neste dispositivo')).toBeVisible()
  await context.setOffline(false)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Ideia offline' })).toBeVisible()
})
