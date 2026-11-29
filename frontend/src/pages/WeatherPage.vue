<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { getWeatherForecast, type WeatherForecast } from '../api/weather'

const forecasts = ref<WeatherForecast[]>([])
const loading = ref(false)
const error = ref('')
const updatedAt = ref('')
let controller: AbortController | undefined

const dateFormatter = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' })
const weekdayFormatter = new Intl.DateTimeFormat('zh-CN', { weekday: 'long' })
const timeFormatter = new Intl.DateTimeFormat('zh-CN', { timeStyle: 'medium', hour12: false })

// DateOnly 没有时区，按本地日期构造，避免解析成 UTC 后产生日期偏移。
function toLocalDate(value: string) {
  const [year = 0, month = 1, day = 1] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

async function loadWeather() {
  if (loading.value) return

  const request = new AbortController()
  controller = request
  loading.value = true
  error.value = ''

  try {
    forecasts.value = await getWeatherForecast(request.signal)
    updatedAt.value = timeFormatter.format(new Date())
  } catch (cause) {
    if (request.signal.aborted) return

    if (cause instanceof Error && cause.name === 'TimeoutError') {
      error.value = '请求超时，请检查后端连接后重试。'
    } else if (cause instanceof TypeError) {
      error.value = '无法连接天气服务，请确认后端已在 http://localhost:5185 启动。'
    } else {
      error.value = cause instanceof Error ? cause.message : '天气加载失败，请稍后重试。'
    }
  } finally {
    loading.value = false
  }
}

onMounted(loadWeather)
onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <main>
    <section class="intro" aria-labelledby="page-title">
      <p class="eyebrow">一个前后端联调的小起点</p>
      <h1 id="page-title">接下来五天，<br class="mobile-break" />天气如何？</h1>
      <p class="intro-copy">由 Vue 展示，由 ASP.NET Core 提供数据。<br />点击刷新，就能完成一次新的前后端对话。</p>
    </section>

    <section class="forecast-panel" aria-labelledby="forecast-title" :aria-busy="loading">
      <div class="panel-header">
        <div>
          <h2 id="forecast-title">五日天气预报</h2>
          <p class="update-status" role="status" aria-live="polite">
            <template v-if="loading">正在获取天气数据…</template>
            <template v-else-if="updatedAt">上次成功更新于 {{ updatedAt }}</template>
            <template v-else>等待获取数据</template>
          </p>
        </div>
        <button class="refresh-button" type="button" :disabled="loading" @click="loadWeather">
          <svg :class="{ spinning: loading }" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <path d="M20 7v5h-5M4 17v-5h5" />
            <path d="M6.1 7a7 7 0 0 1 11.6-1L20 9M4 15l2.3 3A7 7 0 0 0 17.9 17" />
          </svg>
          {{ loading ? '加载中…' : error ? '重试' : '刷新天气' }}
        </button>
      </div>

      <div v-if="error" class="error-notice" role="alert">
        <strong>暂时没能获取天气</strong>
        <p>{{ error }}</p>
        <p v-if="forecasts.length">下方保留的是上次成功获取的数据。</p>
      </div>

      <div v-if="forecasts.length" class="table-wrapper">
        <table>
          <caption class="sr-only">未来五天的日期、天气描述、摄氏温度与华氏温度</caption>
          <thead>
            <tr><th scope="col">日期</th><th scope="col">天气描述</th><th scope="col">摄氏</th><th scope="col">华氏</th></tr>
          </thead>
          <tbody>
            <tr v-for="forecast in forecasts" :key="forecast.date">
              <th scope="row">
                <time :datetime="forecast.date">{{ dateFormatter.format(toLocalDate(forecast.date)) }}</time>
                <span class="weekday">{{ weekdayFormatter.format(toLocalDate(forecast.date)) }}</span>
              </th>
              <td><span class="summary">{{ forecast.summary ?? '暂无描述' }}</span></td>
              <td class="temperature">{{ forecast.temperatureC }}<span class="unit">°C</span></td>
              <td class="fahrenheit">{{ forecast.temperatureF }}<span class="unit">°F</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else-if="loading" class="empty-state">正在连接天气服务…</div>
      <div v-else-if="!error" class="empty-state">接口暂未返回天气数据，可以点击刷新再试一次。</div>

      <div class="panel-footer">
        <span class="demo-dot" aria-hidden="true"></span>
        <p>演示数据 · 日期、温度与描述由后端生成，温度和描述独立随机，不代表真实天气。</p>
      </div>
    </section>

    <aside class="connection-note" aria-label="接口调用说明">
      <span class="connection-label">本页调用</span>
      <code>GET /api/weatherforecast</code>
      <p>开发时由 Vite 代理至后端 <code>/weatherforecast</code>，无需浏览器跨域访问。</p>
    </aside>
  </main>
</template>
