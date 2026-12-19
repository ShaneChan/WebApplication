<script setup lang="ts">
import { onActivated, useTemplateRef } from 'vue'
import TodoForm from '../components/todo/TodoForm.vue'
import TodoList from '../components/todo/TodoList.vue'
import { useTodos } from '../composables/useTodos'

const form = useTemplateRef('form')
const {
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
} = useTodos()

// KeepAlive 首次挂载和返回待办页时都会激活，进行中的请求由 useTodos 接管。
onActivated(loadTodos)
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
        <button class="todo-secondary" type="button" :disabled="busy" @click="loadTodos">刷新列表</button>
      </div>

      <TodoForm ref="form" :disabled="!loaded || busy" :adding="pending === 'add'" :add-todo="addTodo" />

      <div aria-live="assertive" aria-atomic="true">
        <Transition name="notice-slide">
          <div v-if="mutationError || loadError" class="error-notice" role="alert">
            <p v-if="mutationError">{{ mutationError }}</p>
            <p v-if="loadError">列表加载失败，{{ loadError }}</p>
          </div>
        </Transition>
      </div>
      <div role="status" aria-atomic="true">
        <Transition name="notice-slide">
          <p v-if="notice" class="todo-notice">{{ notice }}</p>
        </Transition>
      </div>

      <TodoList
        :todos="todos"
        :loaded="loaded"
        :pending="pending"
        :remove-todo="removeTodo"
        @toggle="toggleTodo"
        @focus-form="form?.focus()"
      />
    </section>
  </main>
</template>

<style scoped>
.todo-notice {
  margin: 0;
  padding: 0 28px 12px;
  color: var(--accent);
  font-size: 12px;
}
@media (max-width: 600px) {
  .todo-notice {
    padding-inline: 16px;
  }
}
</style>
