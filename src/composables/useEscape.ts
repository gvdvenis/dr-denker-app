import { onMounted, onUnmounted, watch, type Ref } from 'vue'

// Esc closes the topmost open dialog, unless something inside it used the key first (it calls preventDefault)
const stack: (() => void)[] = []
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.defaultPrevented || !stack.length) return
  e.preventDefault()
  stack[stack.length - 1]()
})

// For a dialog that is open while mounted; pass `open` for one that stays mounted and opens and closes
export function useEscape(close: () => void, open?: Ref<boolean>) {
  const add = () => { if (!stack.includes(close)) stack.push(close) }
  const remove = () => { const i = stack.indexOf(close); if (i >= 0) stack.splice(i, 1) }
  if (open) watch(open, o => (o ? add() : remove()), { immediate: true })
  else onMounted(add)
  onUnmounted(remove)
}
