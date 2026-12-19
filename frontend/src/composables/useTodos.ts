import { computed, ref } from 'vue'
import { createTodo, deleteTodo, getTodos, setTodoCompletion, type Todo } from '../api/todos'
import { useNotice } from './useNotice'

type Mutation = 'add' | 'toggle' | 'delete'
export type TodoOperation = 'load' | Mutation
const failureLabels = { add: '新增失败', toggle: '更新完成状态失败', delete: '删除失败' }

function errorMessage(cause: unknown) {
  if (cause instanceof Error && (cause.name === 'TimeoutError' || cause instanceof TypeError)) {
    return '请求超时或连接中断，请检查后端是否启动，并先刷新列表确认结果。'
  }
  return cause instanceof Error ? cause.message : '操作未完成，请稍后重试。'
}

export function useTodos() {
  const todos = ref<Todo[]>([])
  const loaded = ref(false)
  const pending = ref<TodoOperation | null>(null)
  const busy = computed(() => pending.value !== null)
  const completedCount = computed(() => todos.value.filter((item) => item.isCompleted).length)
  const loadError = ref('')
  const mutationError = ref('')
  const { notice, showNotice, clearNotice } = useNotice()

  async function loadTodos() {
    if (busy.value) return
    pending.value = 'load'
    loadError.value = ''
    try {
      todos.value = await getTodos()
      loaded.value = true
    } catch (cause) {
      loadError.value = errorMessage(cause)
    } finally {
      pending.value = null
    }
  }

  async function mutate(kind: Mutation, save: () => Promise<void>, message: string) {
    if (!loaded.value || busy.value) return false
    pending.value = kind
    mutationError.value = ''
    clearNotice()
    try {
      await save()
      showNotice(message)
      return true
    } catch (cause) {
      mutationError.value = `${failureLabels[kind]}，${errorMessage(cause)}`
      return false
    } finally {
      pending.value = null
    }
  }

  function addTodo(title: string) {
    return mutate(
      'add',
      async () => {
        const created = await createTodo(title)
        todos.value.unshift(created)
      },
      '已新增待办。',
    )
  }

  function toggleTodo(item: Todo) {
    const completed = !item.isCompleted
    return mutate(
      'toggle',
      async () => {
        await setTodoCompletion(item.id, completed)
        item.isCompleted = completed
      },
      completed ? '已标记为完成。' : '已恢复为未完成。',
    )
  }

  function removeTodo(id: number) {
    return mutate(
      'delete',
      async () => {
        await deleteTodo(id)
        todos.value = todos.value.filter((item) => item.id !== id)
      },
      '已删除待办。',
    )
  }

  return {
    todos,
    loaded,
    pending,
    busy,
    completedCount,
    loadError,
    mutationError,
    notice,
    loadTodos,
    addTodo,
    toggleTodo,
    removeTodo,
  }
}
