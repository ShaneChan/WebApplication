import { expect, test } from '@playwright/test'
import type { Todo } from '../src/api/todos'

// Match HTTP endpoints without intercepting Vite's /src/api/todos.ts module.
const isTodoApi = (url: URL) => /^\/api\/todos(?:\/[^/]+(?:\/completion)?)?$/.test(url.pathname)

test('从天气页进入待办，新增后刷新仍显示，确认后删除', async ({ page }) => {
  let todos: Todo[] = []
  let deletes = 0
  await page.route(isTodoApi, async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() === 'GET' && path === '/api/todos') {
      await route.fulfill({ json: todos })
    } else if (request.method() === 'POST' && path === '/api/todos') {
      expect(request.postDataJSON()).toEqual({ title: '复习 EF Core' })
      const item = { id: 1, title: '复习 EF Core', isCompleted: false, createdAt: '2026-11-18T12:30:00Z' }
      todos = [item]
      await route.fulfill({ status: 201, json: item })
    } else if (request.method() === 'DELETE' && path === '/api/todos/1') {
      deletes += 1
      todos = []
      await route.fulfill({ status: 204 })
    } else {
      await route.fulfill({ status: 501 })
    }
  })

  await page.goto('/')
  await page.getByRole('link', { name: '待办事项' }).click()
  await expect(page).toHaveURL(/\/todos$/)
  await expect(page.getByText('还没有待办，在上方添加第一条吧。')).toBeVisible()

  const title = page.getByLabel('待办标题')
  await title.fill('   ')
  await expect(page.getByRole('button', { name: '新增待办' })).toBeDisabled()
  await title.fill('  复习 EF Core  ')
  await title.press('Enter')
  const item = page.getByRole('listitem').filter({ hasText: '复习 EF Core' })
  await expect(item).toBeVisible()
  await expect(title).toBeEmpty()

  await page.reload()
  await expect(item).toBeVisible()
  await item.getByRole('button', { name: '删除：复习 EF Core' }).click()
  await item.getByRole('button', { name: '取消' }).click()
  await expect(item).toBeVisible()
  expect(deletes).toBe(0)

  await item.getByRole('button', { name: '删除：复习 EF Core' }).click()
  await item.getByRole('button', { name: '确认删除' }).click()
  await expect(page.getByText('还没有待办，在上方添加第一条吧。')).toBeVisible()
  expect(deletes).toBe(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth),
  )
})

test('加载失败可以重试，新增失败保留输入，删除失败保留记录', async ({ page }) => {
  let failedLoad = false
  await page.route(isTodoApi, async (route) => {
    if (route.request().method() === 'GET' && failedLoad) {
      await route.fulfill({ json: [{ id: 12, title: '保留这一条', isCompleted: true, createdAt: '2026-11-18T12:30:00Z' }] })
    } else {
      failedLoad = true
      await route.fulfill({ status: 503 })
    }
  })

  await page.goto('/todos')
  await expect(page.getByRole('alert')).toContainText('HTTP 503')
  await page.getByRole('button', { name: '刷新列表' }).click()
  const item = page.getByRole('listitem').filter({ hasText: '保留这一条' })
  await expect(item).toContainText('已完成')
  await expect(page.getByRole('alert')).toHaveCount(0)

  const title = page.getByLabel('待办标题')
  await title.fill('还没有保存的标题')
  await page.getByRole('button', { name: '新增待办' }).click()
  await expect(page.getByRole('alert')).toContainText('HTTP 503')
  await expect(title).toHaveValue('还没有保存的标题')

  await item.getByRole('button', { name: '删除：保留这一条' }).click()
  await item.getByRole('button', { name: '确认删除' }).click()
  await expect(page.getByRole('alert')).toContainText('HTTP 503')
  await expect(item).toBeVisible()
})

test('勾选只保存完成状态，并通过已有的状态容器播报成功', async ({ page }) => {
  let saved = { id: 1, title: '旧标题', isCompleted: false, createdAt: '2026-11-18T12:30:00Z' }
  await page.route(isTodoApi, async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() === 'GET' && path === '/api/todos') {
      await route.fulfill({ json: [saved] })
    } else if (request.method() === 'PATCH' && path === '/api/todos/1/completion') {
      const update = request.postDataJSON()
      expect(update).toEqual({ isCompleted: true })
      saved = { ...saved, ...update }
      await route.fulfill({ status: 204 })
    } else {
      await route.fulfill({ status: 501 })
    }
  })

  await page.goto('/todos')
  const toggle = page.getByRole('button', { name: '标记完成：旧标题' })
  await expect(toggle).toBeVisible()
  const status = page.getByRole('status')
  await expect(status).toBeEmpty()
  const statusBeforeUpdate = await status.elementHandle()

  saved = { ...saved, title: '另一处修改后的标题' }
  await toggle.click()
  await expect(page.getByRole('button', { name: '标记未完成：旧标题' })).toBeVisible()
  await expect(status).toHaveText('已标记为完成。')
  expect(await statusBeforeUpdate.evaluate((element) => element.isConnected && element.textContent)).toBe('已标记为完成。')

  await page.getByRole('button', { name: '刷新列表' }).click()
  await expect(page.getByRole('button', { name: '标记未完成：另一处修改后的标题' })).toBeVisible()
})

test('保存还没完成时切到天气再返回，保存成功后自动更新列表', async ({ page }) => {
  let todos: Todo[] = []
  let releaseSave!: () => void
  const saveGate = new Promise<void>((resolve) => { releaseSave = resolve })
  await page.route(isTodoApi, async (route) => {
    const request = route.request()
    if (request.method() === 'GET') {
      await route.fulfill({ json: todos })
    } else if (request.method() === 'POST') {
      await saveGate
      const item = { id: 1, title: '慢请求保存的待办', isCompleted: false, createdAt: '2026-11-18T12:30:00Z' }
      todos = [item]
      await route.fulfill({ status: 201, json: item })
    } else {
      await route.fulfill({ status: 501 })
    }
  })

  await page.goto('/todos')
  await expect(page.getByText('还没有待办，在上方添加第一条吧。')).toBeVisible()
  const title = page.getByLabel('待办标题')
  await title.fill('慢请求保存的待办')

  try {
    const saving = page.waitForRequest((request) =>
      request.method() === 'POST' && isTodoApi(new URL(request.url())))
    await page.getByRole('button', { name: '新增待办' }).click()
    await saving
    await page.getByRole('link', { name: '天气', exact: true }).click()
    await expect(page.getByRole('heading', { name: '五日天气预报' })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('button', { name: '保存中…' })).toBeDisabled()
  } finally {
    releaseSave()
  }

  await expect(page.getByRole('listitem')).toContainText('慢请求保存的待办')
  await expect(title).toBeEmpty()
})
