<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import TodoPage from './pages/TodoPage.vue'
import WeatherPage from './pages/WeatherPage.vue'

const currentPath = ref(window.location.pathname)
const isTodos = computed(() => /^\/todos\/?$/.test(currentPath.value))

watchEffect(() => {
  document.title = isTodos.value ? '待办事项 · Vue + .NET' : '天气预报 · Vue + .NET'
})

function syncPath() {
  currentPath.value = window.location.pathname
}

function navigate(path: string, event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  event.preventDefault()
  if (currentPath.value === path) return
  window.history.pushState(null, '', path)
  currentPath.value = path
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
        <a href="/" :aria-current="isTodos ? undefined : 'page'" @click="navigate('/', $event)">天气</a>
        <a href="/todos" :aria-current="isTodos ? 'page' : undefined" @click="navigate('/todos', $event)">待办事项</a>
      </nav>
    </header>

    <Transition name="page-fade" mode="out-in">
      <KeepAlive include="TodoPage">
        <TodoPage v-if="isTodos" key="todos" />
        <WeatherPage v-else key="weather" />
      </KeepAlive>
    </Transition>

    <footer class="site-footer">从一个接口开始，连接页面与服务。</footer>
  </div>
</template>
