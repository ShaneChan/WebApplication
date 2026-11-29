// 与后端 WeatherForecast 的默认 camelCase JSON 属性保持一致。
export interface WeatherForecast {
  date: string
  temperatureC: number
  temperatureF: number
  summary: string | null
}

function isWeatherForecast(value: unknown): value is WeatherForecast {
  if (typeof value !== 'object' || value === null) return false

  const item = value as Record<string, unknown>
  return (
    typeof item.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
    typeof item.temperatureC === 'number' &&
    Number.isFinite(item.temperatureC) &&
    typeof item.temperatureF === 'number' &&
    Number.isFinite(item.temperatureF) &&
    (typeof item.summary === 'string' || item.summary === null)
  )
}

export async function getWeatherForecast(signal?: AbortSignal): Promise<WeatherForecast[]> {
  // 超时与组件卸载均可取消请求，避免一直停留在加载状态。
  const timeout = AbortSignal.timeout(10_000)
  const response = await fetch('/api/weatherforecast', {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })

  if (!response.ok) {
    throw new Error(`天气接口请求失败（HTTP ${response.status}），请确认后端已正常启动。`)
  }

  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new Error('接口未返回 JSON，请检查 /api 的代理或部署配置。')
  }

  const data: unknown = await response.json()
  if (!Array.isArray(data) || !data.every(isWeatherForecast)) {
    throw new Error('天气数据格式与预期不一致，请检查后端接口。')
  }

  return data
}
