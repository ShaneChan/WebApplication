<script setup lang="ts">
import TodoPage from './pages/TodoPage.vue'
import WeatherPage from './pages/WeatherPage.vue'

const isTodos = /^\/todos\/?$/.test(window.location.pathname)
if (isTodos) document.title = '待办事项 · Vue + .NET'
</script>

<template>
  <div class="page-shell">
    <header class="site-header">
      <a class="brand" href="/" aria-label="天气预报首页">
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
        <a href="/" :aria-current="isTodos ? undefined : 'page'">天气</a>
        <a href="/todos" :aria-current="isTodos ? 'page' : undefined">待办事项</a>
      </nav>
    </header>

    <TodoPage v-if="isTodos" />
    <WeatherPage v-else />

    <footer class="site-footer">从一个接口开始，连接页面与服务。</footer>
  </div>
</template>
