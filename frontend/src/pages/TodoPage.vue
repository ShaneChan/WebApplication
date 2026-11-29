<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { createTodo, deleteTodo, getTodos, type Todo } from '../api/todos'

const todos = ref<Todo[]>([])
const title = ref('')
const loading = ref(false)
const loaded = ref(false)
const adding = ref(false)
const confirmingId = ref<number | null>(null)
const deleting = ref(false)
const error = ref('')
const notice = ref('')
const busy = computed(() => loading.value || adding.value || deleting.value)
const maxTitleLength = 200
const dateFormat = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })

function errorMessage(cause: unknown) {
  if (cause instanceof Error && (cause.name === 'TimeoutError' || cause instanceof TypeError)) {
    return '请求超时或连接中断，请检查后端是否启动，并先刷新列表确认结果。'
  }
  return cause instanceof Error ? cause.message : '操作未完成，请稍后重试。'
}

async function loadTodos() {
  if (busy.value) return
  loading.value = true
  confirmingId.value = null
  error.value = ''
  notice.value = ''
  try {
    todos.value = await getTodos()
    loaded.value = true
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    loading.value = false
  }
}

async function addTodo() {
  const value = title.value.trim()
  if (!loaded.value || !value || value.length > maxTitleLength || busy.value) return
  adding.value = true
  confirmingId.value = null
  error.value = ''
  notice.value = ''
  try {
    const created = await createTodo(value)
    todos.value.unshift(created)
    title.value = ''
    notice.value = '已新增待办。'
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    adding.value = false
  }
}

async function removeTodo(id: number) {
  if (busy.value || confirmingId.value !== id) return
  deleting.value = true
  error.value = ''
  notice.value = ''
  try {
    await deleteTodo(id)
    todos.value = todos.value.filter((item) => item.id !== id)
    confirmingId.value = null
    notice.value = '已删除待办。'
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    deleting.value = false
  }
}

onMounted(loadTodos)
</script>

<template>
  <main>
    <section class="intro" aria-labelledby="page-title">
      <p class="eyebrow">个人清单</p>
      <h1 id="page-title">待办事项</h1>
      <p class="intro-copy">记下要做的事。待办会保存到数据库，刷新页面后仍然能看到。</p>
    </section>

    <section class="forecast-panel todo-panel" aria-labelledby="list-title">
      <div class="panel-header">
        <h2 id="list-title">我的待办</h2>
        <button class="todo-secondary" type="button" :disabled="busy" @click="loadTodos">刷新列表</button>
      </div>

      <form class="todo-form" @submit.prevent="addTodo">
        <label for="todo-title">待办标题</label>
        <div class="todo-form-row">
          <input id="todo-title" v-model="title" type="text" :maxlength="maxTitleLength"
                 placeholder="例如：复习 EF Core" :disabled="adding" required />
          <button class="refresh-button" type="submit" :disabled="!loaded || busy || !title.trim()">
            {{ adding ? '保存中…' : '新增待办' }}
          </button>
        </div>
      </form>

      <p v-if="error" class="error-notice" role="alert">{{ error }}</p>
      <p class="todo-notice" role="status" v-text="notice" />

      <p v-if="loading" class="empty-state" role="status">正在加载待办…</p>
      <p v-else-if="!loaded" class="empty-state">列表还未加载，可点击刷新列表重试。</p>
      <p v-else-if="!todos.length" class="empty-state">还没有待办，在上方添加第一条吧。</p>
      <ul v-else class="todo-list" aria-label="待办列表" :aria-busy="busy">
        <li v-for="item in todos" :key="item.id" class="todo-row">
          <div class="todo-info">
            <p class="todo-name">{{ item.title }}</p>
            <div class="todo-meta">
              <span class="todo-status">{{ item.isCompleted ? '已完成' : '未完成' }}</span>
              <time :datetime="item.createdAt">{{ dateFormat.format(new Date(item.createdAt)) }}</time>
            </div>
          </div>
          <div v-if="confirmingId === item.id" class="todo-actions" role="group" :aria-label="`确认删除：${item.title}`">
            <span>确定删除？</span>
            <button class="todo-secondary" type="button" :disabled="busy" @click="confirmingId = null">取消</button>
            <button class="todo-secondary todo-danger" type="button" :disabled="busy" @click="removeTodo(item.id)">
              {{ deleting ? '删除中…' : '确认删除' }}
            </button>
          </div>
          <button v-else class="todo-secondary todo-danger" type="button" :aria-label="`删除：${item.title}`"
                  :disabled="busy" @click="confirmingId = item.id">删除</button>
        </li>
      </ul>
    </section>
  </main>
</template>

<style scoped>
.todo-panel h2, .todo-panel .empty-state { margin: 0; }
.todo-form { padding: 0 30px 22px; }
.todo-form label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 8px; }
.todo-form-row { display: flex; gap: 10px; }
.todo-form input {
  flex: 1;
  min-width: 0;
  color: var(--text);
  background: var(--soft);
  border: 1px solid var(--line);
  border-radius: 8px;
  font: inherit;
  padding: 9px 12px;
}
.todo-form input::placeholder { color: var(--muted); }
.todo-form input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.todo-secondary {
  color: var(--text);
  background: transparent;
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 8px 12px;
  min-height: 38px;
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
}
.todo-secondary:hover:not(:disabled) { background: var(--soft); }
.todo-secondary:disabled { opacity: .6; cursor: not-allowed; }
.todo-danger { color: var(--error-text); }
.todo-danger:hover:not(:disabled) { background: var(--error-bg); }
.todo-notice { margin: 0; color: var(--accent); font-size: 12px; }
.todo-notice:not(:empty) { padding: 0 30px 10px; }
.todo-list { list-style: none; padding: 0; margin: 0; }
.todo-row { display: flex; align-items: center; gap: 16px; justify-content: space-between; padding: 16px 30px; border-top: 1px solid var(--line); }
.todo-info { min-width: 0; }
.todo-name { margin: 0 0 6px; font-weight: 600; overflow-wrap: anywhere; }
.todo-meta, .todo-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; color: var(--muted); font-size: 12px; }
.todo-status { background: var(--soft); padding: 3px 7px; border-radius: 5px; }
@media (max-width: 600px) {
  .todo-form { padding: 0 16px 16px; }
  .todo-notice:not(:empty) { padding-inline: 16px; }
  .todo-row { padding-inline: 16px; flex-wrap: wrap; gap: 10px; }
}
</style>
