import { onActivated, onDeactivated, onScopeDispose, ref } from 'vue'

export function useNotice() {
  const notice = ref('')
  let timer: ReturnType<typeof setTimeout> | undefined
  let active = true
  let pending = ''

  function clearNotice() {
    clearTimeout(timer)
    timer = undefined
    notice.value = ''
    pending = ''
  }

  function showNotice(message: string) {
    clearNotice()
    if (!active) {
      pending = message
      return
    }
    notice.value = message
    timer = setTimeout(clearNotice, 2800)
  }

  // 切页期间完成的操作，等页面回到 DOM 后再播报并开始计时。
  onActivated(() => {
    active = true
    if (pending) showNotice(pending)
  })
  onDeactivated(() => {
    active = false
    clearNotice()
  })
  onScopeDispose(clearNotice)

  return { notice, showNotice, clearNotice }
}
