<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { createTodo, deleteTodo, getTodos, updateTodo, type Todo } from '../api/todos'

const todos = ref<Todo[]>([])
const title = ref('')
const loading = ref(false)
const loaded = ref(false)
const adding = ref(false)
const togglingId = ref<number | null>(null)
const confirmingId = ref<number | null>(null)
const deleting = ref(false)
const error = ref('')
const notice = ref('')
const busy = computed(() => loading.value || adding.value || deleting.value || togglingId.value !== null)
const completedCount = computed(() => todos.value.filter((item) => item.isCompleted).length)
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

async function toggleTodo(item: Todo) {
  if (busy.value) return
  togglingId.value = item.id
  confirmingId.value = null
  error.value = ''
  notice.value = ''
  try {
    const updated = await updateTodo(item.id, item.title, !item.isCompleted)
    todos.value = todos.value.map((entry) => (entry.id === updated.id ? updated : entry))
    notice.value = updated.isCompleted ? '已标记为完成。' : '已恢复为未完成。'
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    togglingId.value = null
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
        <div>
          <h2 id="list-title">我的待办</h2>
          <p v-if="loaded && todos.length" class="update-status">
            共 {{ todos.length }} 项 · 已完成 {{ completedCount }} 项
          </p>
        </div>
        <button class="todo-secondary" type="button" :disabled="busy" @click="loadTodos">刷新列表</button>
      </div>

      <form class="todo-form" @submit.prevent="addTodo">
        <label class="sr-only" for="todo-title">待办标题</label>
        <div class="todo-form-row">
          <input id="todo-title" v-model="title" type="text" :maxlength="maxTitleLength"
                 placeholder="写下一条新待办，例如：复习 EF Core" :disabled="adding" required />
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
        <li v-for="item in todos" :key="item.id" class="todo-row" :class="{ 'is-completed': item.isCompleted }">
          <div class="todo-main">
            <button
              class="todo-check"
              :class="{ 'is-checked': item.isCompleted }"
              type="button"
              :aria-pressed="item.isCompleted"
              :aria-label="item.isCompleted ? `标记未完成：${item.title}` : `标记完成：${item.title}`"
              :disabled="busy"
              @click="toggleTodo(item)"
            >
              <svg v-if="item.isCompleted" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
              </svg>
            </button>
            <div class="todo-info">
              <p class="todo-name">{{ item.title }}</p>
              <div class="todo-meta">
                <span class="todo-status" :class="{ 'is-completed': item.isCompleted }">
                  {{ item.isCompleted ? '已完成' : '未完成' }}
                </span>
                <time :datetime="item.createdAt">{{ dateFormat.format(new Date(item.createdAt)) }}</time>
              </div>
            </div>
          </div>
          <div v-if="confirmingId === item.id" class="todo-actions" role="group" :aria-label="`确认删除：${item.title}`">
            <span>确定删除？</span>
            <button class="todo-secondary" type="button" :disabled="busy" @click="confirmingId = null">取消</button>
            <button class="todo-secondary todo-danger" type="button" :disabled="busy" @click="removeTodo(item.id)">
              {{ deleting ? '删除中…' : '确认删除' }}
            </button>
          </div>
          <button v-else class="todo-secondary todo-danger todo-delete-trigger" type="button" :aria-label="`删除：${item.title}`"
                  :disabled="busy" @click="confirmingId = item.id">删除</button>
        </li>
      </ul>
    </section>
  </main>
</template>

<style scoped>
.todo-panel .empty-state { margin: 0; }
.todo-form { padding: 0 28px 20px; }
.todo-form-row { display: flex; gap: 10px; }
.todo-form input {
  flex: 1;
  min-width: 0;
  color: var(--text);
  background: var(--surface-elevated);
  border: 1px solid var(--line);
  border-radius: 12px;
  font: inherit;
  font-size: 14px;
  padding: 10px 14px;
  box-shadow: var(--input-shadow);
  transition: border-color .15s, box-shadow .15s;
}
.todo-form input:hover:not(:disabled) { border-color: var(--line-strong); }
.todo-form input::placeholder { color: var(--muted); }
.todo-form input:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--focus-ring);
}
.todo-secondary {
  color: var(--text);
  background: transparent;
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 7px 12px;
  min-height: 36px;
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
  transition: background .15s, border-color .15s, transform .1s;
}
.todo-secondary:hover:not(:disabled) { background: var(--soft); border-color: var(--line-strong); }
.todo-secondary:active:not(:disabled) { transform: scale(0.98); }
.todo-secondary:disabled { opacity: .55; cursor: not-allowed; }
.todo-danger { color: var(--error-text); }
.todo-danger:hover:not(:disabled) { background: var(--error-bg); border-color: color-mix(in srgb, var(--error-text) 28%, transparent); }
.todo-delete-trigger { border-color: transparent; }
.todo-notice { margin: 0; color: var(--accent); font-size: 12px; }
.todo-notice:not(:empty) { padding: 0 28px 12px; }
.todo-list { list-style: none; padding: 0; margin: 0; }
.todo-row {
  display: flex;
  align-items: center;
  gap: 16px;
  justify-content: space-between;
  padding: 16px 28px;
  border-top: 1px solid var(--line);
  transition: background .15s;
}
.todo-row:hover { background: var(--row-hover); }
.todo-main { display: flex; align-items: flex-start; gap: 13px; min-width: 0; flex: 1; }
.todo-check {
  width: 22px;
  height: 22px;
  margin-top: 1px;
  flex: 0 0 22px;
  border-radius: 50%;
  border: 1.5px solid var(--line-strong);
  background: var(--surface-elevated);
  color: var(--check-fg);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  cursor: pointer;
  transition: border-color .15s, background .15s, transform .1s;
}
.todo-check:hover:not(:disabled) { border-color: var(--accent); }
.todo-check:active:not(:disabled) { transform: scale(0.92); }
.todo-check.is-checked {
  border-color: var(--tone-mild-text);
  background: var(--tone-mild-text);
}
.todo-check:disabled { opacity: .55; cursor: not-allowed; }
.todo-info { min-width: 0; }
.todo-name { margin: 0 0 6px; font-size: 15px; font-weight: 550; line-height: 1.45; overflow-wrap: anywhere; transition: color .15s, opacity .15s; }
.todo-row.is-completed .todo-name { color: var(--muted); text-decoration: line-through; text-decoration-color: var(--line-strong); }
.todo-meta, .todo-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; color: var(--muted); font-size: 12px; }
.todo-status { background: var(--soft); color: var(--muted); padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 500; }
.todo-status.is-completed { background: var(--tone-mild-bg); color: var(--tone-mild-text); }
@media (max-width: 600px) {
  .todo-form { padding: 0 16px 16px; }
  .todo-notice:not(:empty) { padding-inline: 16px; }
  .todo-row { padding: 14px 16px; flex-wrap: wrap; gap: 10px; }
}
@media (prefers-reduced-motion: reduce) {
  .todo-form input, .todo-secondary, .todo-row, .todo-check, .todo-name { transition: none; }
  .todo-secondary:active:not(:disabled), .todo-check:active:not(:disabled) { transform: none; }
}
</style>
