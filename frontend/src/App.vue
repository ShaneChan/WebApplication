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
        <img src="/weather.svg" alt="" width="36" height="36" />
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
