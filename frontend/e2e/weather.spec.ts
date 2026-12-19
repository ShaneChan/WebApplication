import { expect, test } from '@playwright/test'

test('通过 Vite 代理加载真实后端天气，并支持刷新', async ({ page }, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const responsePromise = page.waitForResponse('/api/weatherforecast')
  await page.goto('/')
  const response = await responsePromise
  expect(response.ok()).toBe(true)
  const forecasts = (await response.json()) as Array<{ temperatureC: number; summary: string }>
  expect(forecasts).toHaveLength(5)
  await expect(page.locator('tbody tr')).toHaveCount(5)
  await expect(page.locator('tbody tr').first()).toContainText(`${forecasts[0]?.temperatureC}`)
  await expect(page.locator('tbody tr').first()).toContainText(forecasts[0]?.summary ?? '')
  await expect(page.getByRole('alert')).toHaveCount(0)

  const refreshPromise = page.waitForResponse('/api/weatherforecast')
  await page.getByRole('button', { name: '刷新天气' }).click()
  expect((await refreshPromise).ok()).toBe(true)
  await expect(page.getByRole('button', { name: '刷新天气' })).toBeEnabled()
  await expect(page.locator('tbody tr')).toHaveCount(5)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  expect(errors).toEqual([])
  await page.screenshot({ path: testInfo.outputPath('weather.png'), fullPage: true })
})

test('首次请求失败时显示错误，重试后恢复真实数据', async ({ page }) => {
  await page.route('**/api/weatherforecast', (route) => route.fulfill({ status: 503, body: 'Unavailable' }), {
    times: 1,
  })
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('HTTP 503')
  await expect(page.locator('tbody tr')).toHaveCount(0)
  await page.getByRole('button', { name: '重试' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(5)
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('刷新失败时保留之前的天气数据', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('tbody tr')).toHaveCount(5)
  const previous = await page.locator('tbody').innerText()
  await page.route('**/api/weatherforecast', (route) => route.fulfill({ status: 502, body: 'Bad Gateway' }))
  await page.getByRole('button', { name: '刷新天气' }).click()
  await expect(page.getByRole('alert')).toContainText('HTTP 502')
  await expect(page.getByRole('alert')).toContainText('上次成功获取的数据')
  await expect(page.locator('tbody')).toHaveText(previous, { useInnerText: true })
})
