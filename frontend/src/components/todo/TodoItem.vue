<script lang="ts">
const dateFormat = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })
</script>

<script setup lang="ts">
import { useTemplateRef } from 'vue'
import type { Todo } from '../../api/todos'

const props = defineProps<{
  item: Todo
  busy: boolean
  confirming: boolean
  deleting: boolean
}>()
const emit = defineEmits<{
  toggle: []
  confirm: []
  cancel: []
  remove: []
}>()

const check = useTemplateRef('check')
const cancelButton = useTemplateRef('cancelButton')
const deleteButton = useTemplateRef('deleteButton')
let pendingFocus: 'cancel' | 'trigger' | null = null

function openConfirm() {
  pendingFocus = 'cancel'
  emit('confirm')
}

function cancelConfirm() {
  pendingFocus = 'trigger'
  emit('cancel')
}

function focusAction() {
  if (pendingFocus === 'cancel') cancelButton.value?.focus()
  if (pendingFocus === 'trigger') deleteButton.value?.focus()
  pendingFocus = null
}

defineExpose({ id: props.item.id, focus: () => check.value?.focus() })
</script>

<template>
  <li class="todo-row" :class="{ 'is-completed': item.isCompleted }">
    <div class="todo-main">
      <button
        ref="check"
        class="todo-check"
        :class="{ 'is-checked': item.isCompleted }"
        type="button"
        :aria-pressed="item.isCompleted"
        :aria-label="item.isCompleted ? `标记未完成：${item.title}` : `标记完成：${item.title}`"
        :disabled="busy"
        @click="emit('toggle')"
      >
        <Transition name="check-pop">
          <svg
            v-if="item.isCompleted"
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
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
    <Transition name="action-swap" mode="out-in" @after-enter="focusAction">
      <div v-if="confirming" key="confirm" class="todo-actions" role="group" :aria-label="`确认删除：${item.title}`">
        <span>确定删除？</span>
        <button class="todo-secondary" ref="cancelButton" type="button" :disabled="busy" @click="cancelConfirm">
          取消
        </button>
        <button class="todo-secondary todo-danger" type="button" :disabled="busy" @click="emit('remove')">
          {{ deleting ? '删除中…' : '确认删除' }}
        </button>
      </div>
      <button
        v-else
        key="trigger"
        ref="deleteButton"
        class="todo-secondary todo-danger todo-delete-trigger"
        type="button"
        :aria-label="`删除：${item.title}`"
        :disabled="busy"
        @click="openConfirm"
      >
        删除
      </button>
    </Transition>
  </li>
</template>

<style scoped>
.todo-danger {
  color: var(--error-text);
}
.todo-danger:hover:not(:disabled) {
  background: var(--error-bg);
  border-color: color-mix(in srgb, var(--error-text) 28%, transparent);
}
.todo-delete-trigger {
  border-color: transparent;
}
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
  transition: background 0.18s ease;
}
.todo-row:hover {
  background: var(--row-hover);
}
.todo-main {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  min-width: 0;
  flex: 1;
}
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
  transition:
    border-color 0.22s ease,
    background 0.22s ease,
    transform 0.16s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.18s ease;
}
.todo-check:hover:not(:disabled) {
  border-color: var(--accent);
  transform: scale(1.06);
}
.todo-check:active:not(:disabled) {
  transform: scale(0.92);
}
.todo-check.is-checked {
  border-color: var(--tone-mild-text);
  background: var(--tone-mild-text);
}
.todo-check:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.todo-info {
  min-width: 0;
}
.todo-name {
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 550;
  line-height: 1.45;
  overflow-wrap: anywhere;
  transition:
    color 0.24s ease,
    opacity 0.24s ease;
}
.todo-row.is-completed .todo-name {
  color: var(--muted);
  opacity: 0.78;
  text-decoration: line-through;
  text-decoration-color: var(--line-strong);
}
.todo-meta,
.todo-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  color: var(--muted);
  font-size: 12px;
}
.todo-status {
  background: var(--soft);
  color: var(--muted);
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  transition:
    background 0.24s ease,
    color 0.24s ease;
}
.todo-status.is-completed {
  background: var(--tone-mild-bg);
  color: var(--tone-mild-text);
}

/* 勾选图标轻弹入场 */
.check-pop-enter-active {
  transition:
    opacity 0.18s ease,
    transform 0.22s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.check-pop-leave-active {
  transition:
    opacity 0.12s ease,
    transform 0.12s ease;
}
.check-pop-enter-from,
.check-pop-leave-to {
  opacity: 0;
  transform: scale(0.45);
}

/* 删除按钮 <-> 二次确认栏平滑切换 */
.action-swap-enter-active,
.action-swap-leave-active {
  transition:
    opacity 0.16s ease,
    transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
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
  .todo-row {
    padding: 14px 16px;
    flex-wrap: wrap;
    gap: 10px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .todo-row,
  .todo-check,
  .todo-name,
  .todo-status,
  .check-pop-enter-active,
  .check-pop-leave-active,
  .action-swap-enter-active,
  .action-swap-leave-active {
    transition: none;
  }
  .todo-check:hover:not(:disabled),
  .todo-check:active:not(:disabled) {
    transform: none;
  }
}
</style>
