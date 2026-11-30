import { ref, onMounted, watch, nextTick } from 'vue'
import { draw } from './wheelDraw.js'
import { playTick, playCelebration } from './wheelAudio.js'

const STORAGE_KEY = 'wheel-spinner'
const DEFAULT_ITEMS = ['Alice', 'Bob', 'Charlie', 'David', 'Eve']

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}
  } catch {
    return {}
  }
}

const save = (state) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {}
}

export const useWheelSpinner = () => {
  const saved = load()

  const canvasRef = ref(null)
  const title     = ref(typeof saved.title === 'string' ? saved.title : '')
  const items     = ref(Array.isArray(saved.items) ? saved.items : [...DEFAULT_ITEMS])
  const inputName = ref('')
  const angle     = ref(0)
  const spinning  = ref(false)
  const winner    = ref(null)

  const redraw = () => draw(canvasRef.value, items.value, angle.value)

  const spin = () => {
    if (spinning.value || items.value.length < 2) return

    winner.value   = null
    spinning.value = true

    let velocity    = Math.random() * 10 + 20
    const slice     = (2 * Math.PI) / items.value.length
    let prevSegment = Math.floor(angle.value / slice)

    const frame = () => {
      velocity    *= 0.97
      angle.value += velocity * (Math.PI / 180)
      redraw()

      const currSegment = Math.floor(angle.value / slice)
      if (currSegment !== prevSegment) {
        playTick()
        prevSegment = currSegment
      }

      if (velocity > 0.2) {
        requestAnimationFrame(frame)
      } else {
        spinning.value = false
        pickWinner()
        playCelebration()
      }
    }

    requestAnimationFrame(frame)
  }

  const pickWinner = () => {
    const n     = items.value.length
    const slice = (2 * Math.PI) / n

    const offset = ((-Math.PI / 2 - angle.value) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)
    winner.value = items.value[Math.floor(offset / slice) % n]
  }

  const addItem = () => {
    const name = inputName.value.trim()
    if (!name) return
    items.value.push(name)
    inputName.value = ''
    winner.value    = null
  }

  const removeItem = (i) => {
    items.value.splice(i, 1)
    winner.value = null
  }

  const clearAll = () => {
    items.value  = []
    winner.value = null
    angle.value  = 0
  }

  onMounted(redraw)
  watch(items, async () => { await nextTick(); redraw() }, { deep: true })

  // Redraw whenever the wheel's on-screen size changes (rotation, window resize, layout change).
  // The canvas only exists while there are 2+ items, so re-observe whenever it (re)mounts.
  watch(canvasRef, (el, _old, onCleanup) => {
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => redraw())
    ro.observe(el)
    onCleanup(() => ro.disconnect())
  }, { immediate: true, flush: 'post' })
  watch([title, items], () => save({ title: title.value, items: items.value }), { deep: true })

  return { canvasRef, title, items, inputName, spinning, winner, spin, addItem, removeItem, clearAll }
}
