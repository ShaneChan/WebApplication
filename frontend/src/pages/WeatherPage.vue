<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { getWeatherForecast, type WeatherForecast } from '../api/weather'

const forecasts = ref<WeatherForecast[]>([])
const loading = ref(false)
const error = ref('')
const updatedAt = ref('')
const renderBatch = ref(0)
let controller: AbortController | undefined

// DateOnly 只表示日历日期，解析和显示都采用 UTC，避免因时区产生日期偏移。
const dateFormatter = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', timeZone: 'UTC' })
const weekdayFormatter = new Intl.DateTimeFormat('zh-CN', { weekday: 'long', timeZone: 'UTC' })
const timeFormatter = new Intl.DateTimeFormat('zh-CN', { timeStyle: 'medium', hour12: false })

const summaryLabels: Record<string, { zh: string; tone: 'tone-cold' | 'tone-mild' | 'tone-warm' }> = {
  Freezing: { zh: '严寒', tone: 'tone-cold' },
  Bracing: { zh: '凛冽', tone: 'tone-cold' },
  Chilly: { zh: '微冷', tone: 'tone-cold' },
  Cool: { zh: '凉爽', tone: 'tone-cold' },
  Mild: { zh: '温和', tone: 'tone-mild' },
  Warm: { zh: '温暖', tone: 'tone-mild' },
  Balmy: { zh: '和煦', tone: 'tone-mild' },
  Hot: { zh: '炎热', tone: 'tone-warm' },
  Sweltering: { zh: '酷热', tone: 'tone-warm' },
  Scorching: { zh: '炙热', tone: 'tone-warm' },
}

function summaryMeta(summary: string | null) {
  if (!summary) return { zh: '暂无描述', en: '', tone: '' }
  const matched = summaryLabels[summary]
  return matched ? { zh: matched.zh, en: summary, tone: matched.tone } : { zh: summary, en: '', tone: '' }
}

const weatherRows = computed(() =>
  forecasts.value.map((forecast) => {
    const date = new Date(forecast.date)
    return {
      ...forecast,
      formattedDate: dateFormatter.format(date),
      weekday: weekdayFormatter.format(date),
      summaryInfo: summaryMeta(forecast.summary),
    }
  }),
)

async function loadWeather() {
  if (loading.value) return

  const request = new AbortController()
  controller = request
  loading.value = true
  error.value = ''

  try {
    forecasts.value = await getWeatherForecast(request.signal)
    renderBatch.value += 1
    updatedAt.value = timeFormatter.format(new Date())
  } catch (cause) {
    if (request.signal.aborted) return

    if (cause instanceof Error && cause.name === 'TimeoutError') {
      error.value = '请求超时，请检查后端连接后重试。'
    } else if (cause instanceof TypeError) {
      error.value = '无法连接天气服务，请确认后端已正常启动后重试。'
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
      <p class="eyebrow">前后端联调示例</p>
      <h1 id="page-title">接下来五天，<br class="mobile-break" />天气如何？</h1>
      <p class="intro-copy">由 Vue 展示，由 ASP.NET Core 提供数据。点击刷新即可重新获取。</p>
    </section>

    <section class="panel" aria-labelledby="forecast-title" :aria-busy="loading">
      <div class="panel-header">
        <div>
          <h2 id="forecast-title">五日天气预报</h2>
          <p class="update-status" role="status" aria-live="polite">
            <template v-if="loading">正在获取天气数据…</template>
            <template v-else-if="updatedAt">上次成功更新于 {{ updatedAt }}</template>
            <template v-else>等待获取数据</template>
          </p>
        </div>
        <button
          class="primary-button"
          :class="{ 'is-loading': loading }"
          type="button"
          :disabled="loading"
          @click="loadWeather"
        >
          <svg
            :class="{ spinning: loading }"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            aria-hidden="true"
          >
            <path d="M20 7v5h-5M4 17v-5h5" />
            <path d="M6.1 7a7 7 0 0 1 11.6-1L20 9M4 15l2.3 3A7 7 0 0 0 17.9 17" />
          </svg>
          {{ loading ? '加载中…' : error ? '重试' : '刷新天气' }}
        </button>
      </div>

      <div aria-live="assertive" aria-atomic="true">
        <Transition name="notice-slide">
          <div v-if="error" class="error-notice" role="alert">
            <strong>暂时没能获取天气</strong>
            <p>{{ error }}</p>
            <p v-if="forecasts.length">下方保留的是上次成功获取的数据。</p>
          </div>
        </Transition>
      </div>

      <Transition name="fade-soft" mode="out-in">
        <div v-if="weatherRows.length" key="table" class="table-wrapper">
          <table>
            <caption class="sr-only">
              未来五天的日期、天气描述、摄氏温度与华氏温度
            </caption>
            <thead>
              <tr>
                <th scope="col">日期</th>
                <th scope="col">天气描述</th>
                <th scope="col">摄氏</th>
                <th scope="col">华氏</th>
              </tr>
            </thead>
            <tbody class="weather-tbody" :class="{ 'is-refreshing': loading }">
              <tr
                v-for="(row, index) in weatherRows"
                :key="`${renderBatch}-${row.date}`"
                class="weather-row"
                :style="`--row-index: ${index}`"
              >
                <th scope="row">
                  <time :datetime="row.date">{{ row.formattedDate }}</time>
                  <span class="weekday">{{ row.weekday }}</span>
                </th>
                <td>
                  <span class="summary-pill" :class="row.summaryInfo.tone">
                    <span>{{ row.summaryInfo.zh }}</span>
                    <span v-if="row.summaryInfo.en" class="summary-en">{{ row.summaryInfo.en }}</span>
                  </span>
                </td>
                <td class="temperature">{{ row.temperatureC }}<span class="unit">°C</span></td>
                <td class="fahrenheit">{{ row.temperatureF }}<span class="unit">°F</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else-if="loading" key="loading" class="empty-state">正在连接天气服务…</div>
        <div v-else-if="!error" key="empty" class="empty-state">接口暂未返回天气数据，可以点击刷新再试一次。</div>
      </Transition>

      <div class="panel-footer">
        <div class="panel-footer-note">
          <span class="demo-dot" aria-hidden="true"></span>
          <p>演示数据 · 温度与描述由后端独立随机生成，不代表真实天气。</p>
        </div>
        <code class="api-chip">GET /api/weatherforecast</code>
      </div>
    </section>
  </main>
</template>
