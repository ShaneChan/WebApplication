<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'

const props = defineProps<{
  disabled: boolean
  adding: boolean
  addTodo: (title: string) => Promise<boolean>
}>()

const title = ref('')
const input = useTemplateRef('input')
const maxTitleLength = 200

async function submit() {
  const value = title.value.trim()
  if (props.disabled || !value || value.length > maxTitleLength) return
  if (await props.addTodo(value)) title.value = ''
}

defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <form class="todo-form" @submit.prevent="submit">
    <label class="sr-only" for="todo-title">待办标题</label>
    <div class="todo-form-row">
      <input
        id="todo-title"
        ref="input"
        v-model="title"
        type="text"
        :maxlength="maxTitleLength"
        placeholder="写下一条新待办，例如：复习 EF Core"
        :disabled="adding"
        required
      />
      <button
        class="primary-button"
        :class="{ 'is-loading': adding }"
        type="submit"
        :disabled="disabled || !title.trim()"
      >
        {{ adding ? '保存中…' : '新增待办' }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.todo-form {
  padding: 0 28px 20px;
}
.todo-form-row {
  display: flex;
  gap: 10px;
}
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
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease,
    background 0.18s ease;
}
.todo-form input:hover:not(:disabled) {
  border-color: var(--line-strong);
}
.todo-form input::placeholder {
  color: var(--muted);
}
.todo-form input:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--focus-ring);
}
.todo-form input:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
@media (max-width: 600px) {
  .todo-form {
    padding: 0 16px 16px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .todo-form input {
    transition: none;
  }
}
</style>
