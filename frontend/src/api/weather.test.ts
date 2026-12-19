import { describe, expect, it, vi } from 'vitest'
import { getWeatherForecast } from './weather'

const forecast = { date: '2026-11-15', temperatureC: 20, temperatureF: 67, summary: 'Mild' }

function mockResponse(response: Response) {
  return vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response))
}

describe('getWeatherForecast', () => {
  it('通过相对 API 路径获取天气，保留后端的两个温度值', async () => {
    mockResponse(Response.json([forecast]))
    expect(await getWeatherForecast()).toEqual([forecast])
    expect(fetch).toHaveBeenCalledWith(
      '/api/weatherforecast',
      expect.objectContaining({
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: expect.any(AbortSignal),
      }),
    )
  })

  it('允许空数组和可空天气描述', async () => {
    mockResponse(Response.json([]))
    expect(await getWeatherForecast()).toEqual([])
    mockResponse(Response.json([{ ...forecast, summary: null }]))
    expect((await getWeatherForecast())[0]?.summary).toBeNull()
  })

  it('接受闰年的 2 月 29 日', async () => {
    const leapDay = { ...forecast, date: '2024-02-29' }
    mockResponse(Response.json([leapDay]))
    expect(await getWeatherForecast()).toEqual([leapDay])
  })

  it.each(['2026-02-30', '2025-02-29', '2026-04-31', '2026-13-01', '0000-01-01'])(
    '拒绝不存在的日历日期 %s',
    async (date) => {
      mockResponse(Response.json([{ ...forecast, date }]))
      await expect(getWeatherForecast()).rejects.toThrow('天气数据格式与预期不一致')
    },
  )

  it('对非成功状态返回可读错误，而不是把错误页当成天气', async () => {
    mockResponse(new Response('Service unavailable', { status: 503 }))
    await expect(getWeatherForecast()).rejects.toThrow('HTTP 503')
  })

  it('识别静态站点回退产生的 HTML 页面', async () => {
    mockResponse(new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }))
    await expect(getWeatherForecast()).rejects.toThrow('接口未返回 JSON')
  })

  it.each([
    {},
    [{ ...forecast, temperatureC: '20' }],
    [{ ...forecast, date: null }],
    [{ ...forecast, temperatureF: null }],
    [{ ...forecast, summary: 1 }],
  ])('拒绝不符合天气接口结构的数据 %#', async (data) => {
    mockResponse(Response.json(data))
    await expect(getWeatherForecast()).rejects.toThrow('天气数据格式与预期不一致')
  })

  it('将网络错误传递给页面处理', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(getWeatherForecast()).rejects.toThrow('Failed to fetch')
  })

  it('请求信号响应调用方的取消操作', async () => {
    const controller = new AbortController()
    mockResponse(Response.json([]))
    await getWeatherForecast(controller.signal)
    const init = vi.mocked(fetch).mock.calls[0]?.[1]
    controller.abort()
    expect(init?.signal?.aborted).toBe(true)
  })
})
