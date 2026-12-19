<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import TodoPage from './pages/TodoPage.vue'
import WeatherPage from './pages/WeatherPage.vue'

function normalizePath(path: string) {
  return path.length > 1 ? path.replace(/\/+$/, '') : path
}

const currentPath = ref(normalizePath(window.location.pathname))
const page = computed<'weather' | 'todos' | 'not-found'>(() => {
  if (currentPath.value === '/') return 'weather'
  if (currentPath.value === '/todos') return 'todos'
  return 'not-found'
})

watchEffect(() => {
  if (page.value === 'todos') {
    document.title = '待办事项 · Vue + .NET'
  } else if (page.value === 'weather') {
    document.title = '天气预报 · Vue + .NET'
  } else {
    document.title = '页面未找到 · Vue + .NET'
  }
})

function syncPath() {
  currentPath.value = normalizePath(window.location.pathname)
}

function navigate(path: string, event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  event.preventDefault()
  const target = normalizePath(path)
  if (currentPath.value === target) return
  window.history.pushState(null, '', target)
  currentPath.value = target
  window.scrollTo({ top: 0 })
}

onMounted(() => window.addEventListener('popstate', syncPath))
onBeforeUnmount(() => window.removeEventListener('popstate', syncPath))
</script>

<template>
  <div class="page-shell">
    <header class="site-header">
      <a class="brand" href="/" aria-label="天气预报首页" @click="navigate('/', $event)">
        <svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">
          <rect width="48" height="48" rx="14" fill="var(--accent)" />
          <g fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round">
            <circle cx="24" cy="24" r="7" />
            <path d="M24 9v3m0 24v3M9 24h3m24 0h3M13.4 13.4l2.1 2.1m17 17 2.1 2.1m0-21.2-2.1 2.1m-17 17-2.1 2.1" />
          </g>
        </svg>
        <span>天气手记</span>
      </a>
      <nav class="site-nav" aria-label="主导航">
        <a href="/" :aria-current="page === 'weather' ? 'page' : undefined" @click="navigate('/', $event)">天气</a>
        <a href="/todos" :aria-current="page === 'todos' ? 'page' : undefined" @click="navigate('/todos', $event)"
          >待办事项</a
        >
      </nav>
    </header>

    <Transition name="page-fade" mode="out-in">
      <KeepAlive include="TodoPage">
        <TodoPage v-if="page === 'todos'" key="todos" />
        <WeatherPage v-else-if="page === 'weather'" key="weather" />
        <main v-else key="not-found">
          <section class="intro" aria-labelledby="not-found-title">
            <p class="eyebrow">404</p>
            <h1 id="not-found-title">页面未找到</h1>
            <p class="intro-copy">当前地址不存在，你可以返回天气首页或查看待办事项。</p>
          </section>
          <section class="panel">
            <div class="panel-header">
              <div>
                <h2>返回可用页面</h2>
                <p class="update-status">可用路径：<code>/</code> 或 <code>/todos</code></p>
              </div>
              <a class="primary-button" href="/" style="text-decoration: none" @click="navigate('/', $event)"
                >返回天气首页</a
              >
            </div>
          </section>
        </main>
      </KeepAlive>
    </Transition>

    <footer class="site-footer">从一个接口开始，连接页面与服务。</footer>
  </div>
</template>
