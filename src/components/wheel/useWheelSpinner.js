import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { draw, segmentColor } from './wheelDraw.js'
import { playSpinStart, playTick } from './wheelAudio.js'
import defaultQuestions from '../../data/questions.json'

const STORAGE_KEY = 'wheel-quiz'

export const TITLE_MAX    = 100
export const QUESTION_MAX = 500
export const ANSWER_MAX   = 150
export const MIN_ANSWERS  = 2
export const MAX_ANSWERS  = 4
export const LETTERS      = ['A', 'B', 'C', 'D']

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

// A "lucky" slice has no quiz: no correct answer and at most one prize text (e.g. "Gift").
export const isLucky = (q) => !Number.isInteger(q?.correct)

const isValidQuestion = (q) => {
  if (!q || typeof q.text !== 'string' || !q.text.trim() || !Array.isArray(q.answers)) return false
  if (!q.answers.every((a) => typeof a === 'string' && a.trim())) return false
  if (isLucky(q)) return q.answers.length <= 1
  return q.answers.length >= MIN_ANSWERS && q.answers.length <= MAX_ANSWERS &&
    q.correct >= 0 && q.correct < q.answers.length
}

const toQuestion = (q) => ({
  id: q.id || newId(),
  text: q.text,
  answers: q.answers,
  correct: isLucky(q) ? null : q.correct,
  used: !!q.used,
})

// Defaults come from src/data/questions.json; entries that don't fit the rules above are skipped.
const makeDefaults = () =>
  defaultQuestions.filter(isValidQuestion).map((q) => toQuestion({ ...q, id: null, used: false }))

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
  const title     = ref(typeof saved.title === 'string' ? saved.title.slice(0, TITLE_MAX) : '')
  const questions = ref(
    Array.isArray(saved.questions)
      ? saved.questions.filter(isValidQuestion).map(toQuestion)
      : makeDefaults(),
  )
  const angle     = ref(0)
  const spinning  = ref(false)
  const resultId  = ref(null)

  // Questions the user removed from the wheel (via the result popup) stay off it until reset.
  const remaining = computed(() => questions.value.filter((q) => !q.used))
  const usedCount = computed(() => questions.value.length - remaining.value.length)

  // Slices show Q1, Q2… (numbered and coloured as in the full list) — text lives in the list and the popup.
  const slices = computed(() =>
    questions.value
      .map((q, i) => ({ q, label: `Q${i + 1}`, color: segmentColor(i) }))
      .filter(({ q }) => !q.used),
  )

  const resultIndex    = computed(() => questions.value.findIndex((q) => q.id === resultId.value))
  const resultQuestion = computed(() => questions.value[resultIndex.value] ?? null)

  const redraw = () => draw(canvasRef.value, slices.value, angle.value)

  const spin = () => {
    if (spinning.value || remaining.value.length < 1) return

    resultId.value = null
    spinning.value = true
    playSpinStart()

    let velocity    = Math.random() * 10 + 20
    const slice     = (2 * Math.PI) / remaining.value.length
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
        pickResult()
      }
    }

    requestAnimationFrame(frame)
  }

  const pickResult = () => {
    const n      = remaining.value.length
    const slice  = (2 * Math.PI) / n
    const offset = ((-Math.PI / 2 - angle.value) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)
    resultId.value = remaining.value[Math.floor(offset / slice) % n].id
  }

  // Closing the popup leaves the question on the wheel so it can come up again.
  const closeResult = () => {
    resultId.value = null
  }

  // "Remove from wheel" takes the shown question off so it can't be picked again (until reset).
  const removeResult = () => {
    const q = questions.value.find((x) => x.id === resultId.value)
    if (q) q.used = true
    resultId.value = null
  }

  const resetUsed = () => {
    questions.value.forEach((q) => { q.used = false })
  }

  const addQuestion = (q) => {
    questions.value.push({ id: newId(), ...q, used: false })
  }

  const updateQuestion = (id, q) => {
    const i = questions.value.findIndex((x) => x.id === id)
    if (i !== -1) questions.value[i] = { id, ...q, used: questions.value[i].used }
  }

  const removeQuestion = (id) => {
    questions.value = questions.value.filter((q) => q.id !== id)
  }

  const clearAll = () => {
    questions.value = []
    resultId.value  = null
    angle.value     = 0
  }

  // Replace the current list with the questions from src/data/questions.json.
  const loadDefaults = () => {
    questions.value = makeDefaults()
    resultId.value  = null
    angle.value     = 0
  }

  onMounted(redraw)
  watch(questions, async () => { await nextTick(); redraw() }, { deep: true })
  watch([title, questions], () => save({ title: title.value, questions: questions.value }), { deep: true })

  // Redraw whenever the wheel's on-screen size changes (rotation, window resize, layout change).
  // The canvas only exists while questions remain on the wheel, so re-observe whenever it (re)mounts.
  watch(canvasRef, (el, _old, onCleanup) => {
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => redraw())
    ro.observe(el)
    onCleanup(() => ro.disconnect())
  }, { immediate: true, flush: 'post' })

  return {
    canvasRef, title, questions, remaining, usedCount, spinning,
    resultIndex, resultQuestion, closeResult, removeResult,
    spin, addQuestion, updateQuestion, removeQuestion, clearAll, resetUsed, loadDefaults,
  }
}
