<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import type { Todo } from '../../api/todos'
import type { TodoOperation } from '../../composables/useTodos'
import TodoItem from './TodoItem.vue'

const props = defineProps<{
  todos: Todo[]
  loaded: boolean
  pending: TodoOperation | null
  removeTodo: (id: number) => Promise<boolean>
}>()
const emit = defineEmits<{
  toggle: [item: Todo]
  focusForm: []
}>()

const confirmingId = ref<number | null>(null)
const rows = useTemplateRef('rows')
const busy = computed(() => props.pending !== null)
const loading = computed(() => props.pending === 'load')

watch(
  () => props.pending,
  (operation) => {
    if (operation && operation !== 'delete') confirmingId.value = null
  },
)

async function confirmDelete(id: number) {
  if (busy.value || confirmingId.value !== id) return
  const index = props.todos.findIndex((item) => item.id === id)
  if (index < 0) return
  const neighbor = props.todos[index + 1] ?? props.todos[index - 1]
  const previousFocus = document.activeElement

  const removed = await props.removeTodo(id)
  if (removed) confirmingId.value = null
  await nextTick()

  // 请求期间用户可能已切页或开始输入，避免抢走新的焦点。
  if (document.activeElement !== previousFocus && document.activeElement !== document.body) return
  if (!removed) {
    if (previousFocus instanceof HTMLElement) previousFocus.focus()
  } else if (neighbor) {
    rows.value?.find((row) => row?.id === neighbor.id)?.focus()
  } else {
    emit('focusForm')
  }
}
</script>

<template>
  <Transition name="fade-soft" mode="out-in">
    <p v-if="loading && !loaded" key="loading" class="empty-state">正在加载待办…</p>
    <p v-else-if="!loaded" key="unloaded" class="empty-state">列表还未加载，可点击刷新列表重试。</p>
    <p v-else-if="!todos.length" key="empty" class="empty-state">还没有待办，在上方添加第一条吧。</p>
    <TransitionGroup
      v-else
      key="list"
      name="todo-item"
      tag="ul"
      class="todo-list"
      :class="{ 'is-refreshing': loading }"
      aria-label="待办列表"
      :aria-busy="busy"
    >
      <TodoItem
        v-for="item in todos"
        :key="item.id"
        ref="rows"
        :item="item"
        :busy="busy"
        :confirming="confirmingId === item.id"
        :deleting="pending === 'delete' && confirmingId === item.id"
        @toggle="emit('toggle', item)"
        @confirm="confirmingId = item.id"
        @cancel="confirmingId = null"
        @remove="confirmDelete(item.id)"
      />
    </TransitionGroup>
  </Transition>
</template>

<style scoped>
.empty-state {
  margin: 0;
}
.todo-list {
  position: relative;
  list-style: none;
  padding: 0;
  margin: 0;
  transition: opacity 0.22s ease;
}
.todo-list.is-refreshing {
  opacity: 0.55;
}

/* 列表增删与重排动画 */
.todo-item-enter-active {
  transition:
    opacity 0.28s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}
.todo-item-leave-active {
  position: absolute;
  left: 0;
  right: 0;
  z-index: 0;
  transition:
    opacity 0.22s ease,
    transform 0.22s ease;
}
.todo-item-move {
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}
.todo-item-enter-from {
  opacity: 0;
  transform: translateY(-10px) scale(0.985);
}
.todo-item-leave-to {
  opacity: 0;
  transform: translateX(16px) scale(0.98);
}

@media (prefers-reduced-motion: reduce) {
  .todo-list,
  .todo-item-enter-active,
  .todo-item-leave-active,
  .todo-item-move {
    transition: none;
  }
}
</style>
