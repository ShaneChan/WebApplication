<script setup lang="ts">
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref } from 'vue'
import { createTodo, deleteTodo, getTodos, setTodoCompletion, type Todo } from '../api/todos'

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
let noticeTimer: ReturnType<typeof setTimeout> | undefined
let isActive = false
let pendingNotice = ''
let hasUnreadMutationError = false
let pendingFocus: { id: number; target: 'cancel' | 'trigger' } | null = null

const busy = computed(() => loading.value || adding.value || deleting.value || togglingId.value !== null)
const completedCount = computed(() => todos.value.filter((item) => item.isCompleted).length)
const maxTitleLength = 200
const dateFormat = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })

function clearNotice() {
  if (noticeTimer) clearTimeout(noticeTimer)
  noticeTimer = undefined
  notice.value = ''
}

function showNotice(text: string) {
  if (!isActive) {
    pendingNotice = text
    return
  }
  pendingNotice = ''
  clearNotice()
  notice.value = text
  noticeTimer = setTimeout(() => {
    notice.value = ''
    noticeTimer = undefined
  }, 2800)
}

function recordMutationError(cause: unknown) {
  error.value = errorMessage(cause)
  if (!isActive) {
    hasUnreadMutationError = true
  }
}

function errorMessage(cause: unknown) {
  if (cause instanceof Error && (cause.name === 'TimeoutError' || cause instanceof TypeError)) {
    return '请求超时或连接中断，请检查后端是否启动，并先刷新列表确认结果。'
  }
  return cause instanceof Error ? cause.message : '操作未完成，请稍后重试。'
}

async function loadTodos(options?: { preserveError?: boolean; preserveNotice?: boolean }) {
  if (busy.value) return
  loading.value = true
  confirmingId.value = null
  if (!options?.preserveError) {
    error.value = ''
    hasUnreadMutationError = false
  }
  if (!options?.preserveNotice) {
    clearNotice()
  }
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
  hasUnreadMutationError = false
  pendingNotice = ''
  clearNotice()
  try {
    const created = await createTodo(value)
    todos.value.unshift(created)
    title.value = ''
    showNotice('已新增待办。')
  } catch (cause) {
    recordMutationError(cause)
  } finally {
    adding.value = false
  }
}

async function toggleTodo(item: Todo) {
  if (busy.value) return
  const isCompleted = !item.isCompleted
  togglingId.value = item.id
  confirmingId.value = null
  error.value = ''
  hasUnreadMutationError = false
  pendingNotice = ''
  clearNotice()
  try {
    await setTodoCompletion(item.id, isCompleted)
    item.isCompleted = isCompleted
    showNotice(isCompleted ? '已标记为完成。' : '已恢复为未完成。')
  } catch (cause) {
    recordMutationError(cause)
  } finally {
    togglingId.value = null
  }
}

async function removeTodo(id: number) {
  if (busy.value || confirmingId.value !== id) return
  deleting.value = true
  error.value = ''
  hasUnreadMutationError = false
  pendingNotice = ''
  clearNotice()
  try {
    await deleteTodo(id)
    todos.value = todos.value.filter((item) => item.id !== id)
    confirmingId.value = null
    showNotice('已删除待办。')
  } catch (cause) {
    recordMutationError(cause)
  } finally {
    deleting.value = false
  }
}

function openDeleteConfirm(id: number) {
  pendingFocus = { id, target: 'cancel' }
  confirmingId.value = id
}

function cancelDeleteConfirm(id: number) {
  pendingFocus = { id, target: 'trigger' }
  confirmingId.value = null
}

function handleActionEnter(id: number, el: Element) {
  if (!pendingFocus || pendingFocus.id !== id) return
  const target = pendingFocus.target
  pendingFocus = null
  if (target === 'cancel') {
    el.querySelector<HTMLButtonElement>('[data-action="cancel"]')?.focus()
  } else if (el instanceof HTMLButtonElement) {
    el.focus()
  }
}

function activatePage() {
  isActive = true
  const preserveError = hasUnreadMutationError
  hasUnreadMutationError = false
  const unreadNotice = pendingNotice
  pendingNotice = ''
  if (unreadNotice) {
    showNotice(unreadNotice)
  }
  void loadTodos({ preserveError, preserveNotice: Boolean(unreadNotice) })
}

onMounted(activatePage)
onActivated(activatePage)

onDeactivated(() => {
  isActive = false
  clearNotice()
})

onBeforeUnmount(() => {
  isActive = false
  clearNotice()
})
</script>

<template>
  <main>
    <section class="intro" aria-labelledby="page-title">
      <p class="eyebrow">个人清单</p>
      <h1 id="page-title">待办事项</h1>
      <p class="intro-copy">记下要做的事。待办会保存到数据库，刷新页面后仍然能看到。</p>
    </section>

    <section class="panel todo-panel" aria-labelledby="list-title">
      <div class="panel-header">
        <div>
          <h2 id="list-title">我的待办</h2>
          <Transition name="fade-soft" mode="out-in">
            <p v-if="loaded && todos.length" key="count" class="update-status">
              共 {{ todos.length }} 项 · 已完成 {{ completedCount }} 项
            </p>
          </Transition>
        </div>
        <button class="todo-secondary" type="button" :disabled="busy" @click="loadTodos()">刷新列表</button>
      </div>

      <form class="todo-form" @submit.prevent="addTodo">
        <label class="sr-only" for="todo-title">待办标题</label>
        <div class="todo-form-row">
          <input id="todo-title" v-model="title" type="text" :maxlength="maxTitleLength"
                 placeholder="写下一条新待办，例如：复习 EF Core" :disabled="adding" required />
          <button class="primary-button" :class="{ 'is-loading': adding }" type="submit" :disabled="!loaded || busy || !title.trim()">
            {{ adding ? '保存中…' : '新增待办' }}
          </button>
        </div>
      </form>

      <div aria-live="assertive" aria-atomic="true">
        <Transition name="notice-slide">
          <p v-if="error" class="error-notice" role="alert">{{ error }}</p>
        </Transition>
      </div>
      <div role="status" aria-atomic="true">
        <Transition name="notice-slide">
          <p v-if="notice" class="todo-notice">{{ notice }}</p>
        </Transition>
      </div>

      <Transition name="fade-soft" mode="out-in">
        <p v-if="loading && !loaded" key="loading" class="empty-state">正在加载待办…</p>
        <p v-else-if="!loaded" key="unloaded" class="empty-state">列表还未加载，可点击刷新列表重试。</p>
        <p v-else-if="!todos.length" key="empty" class="empty-state">还没有待办，在上方添加第一条吧。</p>
        <TransitionGroup v-else key="list" name="todo-item" tag="ul" class="todo-list" :class="{ 'is-refreshing': loading }" aria-label="待办列表" :aria-busy="busy">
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
                <Transition name="check-pop">
                  <svg v-if="item.isCompleted" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                  </svg>
                </Transition>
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
            <Transition name="action-swap" mode="out-in" @after-enter="(el) => handleActionEnter(item.id, el)">
              <div v-if="confirmingId === item.id" key="confirm" class="todo-actions" role="group" :aria-label="`确认删除：${item.title}`">
                <span>确定删除？</span>
                <button class="todo-secondary" data-action="cancel" type="button" :disabled="busy" @click="cancelDeleteConfirm(item.id)">取消</button>
                <button class="todo-secondary todo-danger" type="button" :disabled="busy" @click="removeTodo(item.id)">
                  {{ deleting ? '删除中…' : '确认删除' }}
                </button>
              </div>
              <button v-else key="trigger" class="todo-secondary todo-danger todo-delete-trigger" type="button" :aria-label="`删除：${item.title}`"
                      :disabled="busy" @click="openDeleteConfirm(item.id)">删除</button>
            </Transition>
          </li>
        </TransitionGroup>
      </Transition>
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
  transition: border-color .18s ease, box-shadow .18s ease, background .18s ease;
}
.todo-form input:hover:not(:disabled) { border-color: var(--line-strong); }
.todo-form input::placeholder { color: var(--muted); }
.todo-form input:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--focus-ring);
}
.todo-form input:disabled {
  opacity: .65;
  cursor: not-allowed;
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
  transition: background .18s ease, border-color .18s ease, color .18s ease, transform .12s ease;
}
.todo-secondary:hover:not(:disabled) { background: var(--soft); border-color: var(--line-strong); }
.todo-secondary:active:not(:disabled) { transform: scale(0.97); }
.todo-secondary:disabled { opacity: .55; cursor: not-allowed; }
.todo-danger { color: var(--error-text); }
.todo-danger:hover:not(:disabled) { background: var(--error-bg); border-color: color-mix(in srgb, var(--error-text) 28%, transparent); }
.todo-delete-trigger { border-color: transparent; }
.todo-notice { margin: 0; padding: 0 28px 12px; color: var(--accent); font-size: 12px; }
.todo-list { position: relative; list-style: none; padding: 0; margin: 0; transition: opacity .22s ease; }
.todo-list.is-refreshing { opacity: .55; }
.todo-row {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 16px;
  justify-content: space-between;
  padding: 16px 28px;
  border-top: 1px solid var(--line);
  background: var(--surface);
  transition: background .18s ease;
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
  transition: border-color .22s ease, background .22s ease, transform .16s cubic-bezier(0.22, 1, 0.36, 1), box-shadow .18s ease;
}
.todo-check:hover:not(:disabled) { border-color: var(--accent); transform: scale(1.06); }
.todo-check:active:not(:disabled) { transform: scale(0.92); }
.todo-check.is-checked {
  border-color: var(--tone-mild-text);
  background: var(--tone-mild-text);
}
.todo-check:disabled { opacity: .55; cursor: not-allowed; }
.todo-info { min-width: 0; }
.todo-name {
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 550;
  line-height: 1.45;
  overflow-wrap: anywhere;
  transition: color .24s ease, opacity .24s ease;
}
.todo-row.is-completed .todo-name {
  color: var(--muted);
  opacity: .78;
  text-decoration: line-through;
  text-decoration-color: var(--line-strong);
}
.todo-meta, .todo-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; color: var(--muted); font-size: 12px; }
.todo-status {
  background: var(--soft);
  color: var(--muted);
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  transition: background .24s ease, color .24s ease;
}
.todo-status.is-completed { background: var(--tone-mild-bg); color: var(--tone-mild-text); }

/* 列表增删与重排动画 */
.todo-item-enter-active {
  transition: opacity .28s cubic-bezier(0.22, 1, 0.36, 1), transform .28s cubic-bezier(0.22, 1, 0.36, 1);
}
.todo-item-leave-active {
  position: absolute;
  left: 0;
  right: 0;
  z-index: 0;
  transition: opacity .22s ease, transform .22s ease;
}
.todo-item-move {
  transition: transform .28s cubic-bezier(0.22, 1, 0.36, 1);
}
.todo-item-enter-from {
  opacity: 0;
  transform: translateY(-10px) scale(0.985);
}
.todo-item-leave-to {
  opacity: 0;
  transform: translateX(16px) scale(0.98);
}

/* 勾选图标轻弹入场 */
.check-pop-enter-active {
  transition: opacity .18s ease, transform .22s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.check-pop-leave-active {
  transition: opacity .12s ease, transform .12s ease;
}
.check-pop-enter-from,
.check-pop-leave-to {
  opacity: 0;
  transform: scale(0.45);
}

/* 删除按钮 <-> 二次确认栏平滑切换 */
.action-swap-enter-active,
.action-swap-leave-active {
  transition: opacity .16s ease, transform .18s cubic-bezier(0.22, 1, 0.36, 1);
}
.action-swap-enter-from {
  opacity: 0;
  transform: translateX(6px);
}
.action-swap-leave-to {
  opacity: 0;
  transform: translateX(-6px);
}

@media (max-width: 600px) {
  .todo-form { padding: 0 16px 16px; }
  .todo-notice { padding-inline: 16px; }
  .todo-row { padding: 14px 16px; flex-wrap: wrap; gap: 10px; }
}
@media (prefers-reduced-motion: reduce) {
  .todo-form input, .todo-secondary, .todo-list, .todo-row, .todo-check, .todo-name, .todo-status,
  .todo-item-enter-active, .todo-item-leave-active, .todo-item-move,
  .check-pop-enter-active, .check-pop-leave-active,
  .action-swap-enter-active, .action-swap-leave-active { transition: none; }
  .todo-secondary:active:not(:disabled), .todo-check:hover:not(:disabled), .todo-check:active:not(:disabled) { transform: none; }
}
</style>
