<template>
  <form class="space-y-4" @submit.prevent="submit" novalidate>
    <div class="space-y-1.5">
      <label for="q-text" class="text-xs font-bold uppercase tracking-widest text-gray-400">
        {{ editing ? 'Edit question' : 'New question' }}
      </label>
      <textarea
        id="q-text"
        ref="textRef"
        v-model="text"
        rows="1"
        placeholder="Type your question, e.g. What is the capital of France?"
        :maxlength="QUESTION_MAX"
        :disabled="disabled"
        @keydown.enter.prevent
        class="block w-full resize-none overflow-hidden border border-gray-300 rounded-xl px-3 py-2.5 text-base font-semibold leading-relaxed break-words focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-50"
      />
      <p
        class="text-right text-xs tabular-nums"
        :class="text.length >= QUESTION_MAX ? 'text-red-500 font-semibold' : 'text-gray-400'"
      >
        {{ text.length }} / {{ QUESTION_MAX }}
      </p>
    </div>

    <fieldset class="space-y-2" :disabled="disabled">
      <legend class="mb-2 text-xs text-gray-500">
        <span class="font-bold uppercase tracking-widest text-gray-400">Answers</span>
        — tap a letter to mark the correct one
      </legend>

      <div v-for="(_, i) in answers" :key="i" class="flex items-center gap-2">
        <label
          class="shrink-0 grid place-items-center w-10 h-10 rounded-lg text-sm font-bold cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-500"
          :class="correct === i ? 'bg-green-500 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'"
          :title="`Mark ${LETTERS[i]} as the correct answer`"
        >
          <input
            v-model="correct"
            type="radio"
            name="correct-answer"
            :value="i"
            class="sr-only"
            :aria-label="`Answer ${LETTERS[i]} is correct`"
          />
          {{ correct === i ? '✓' : LETTERS[i] }}
        </label>
        <input
          v-model="answers[i]"
          type="text"
          :maxlength="ANSWER_MAX"
          :placeholder="i < MIN_ANSWERS ? `Answer ${LETTERS[i]}` : `Answer ${LETTERS[i]} (optional)`"
          :aria-label="`Answer ${LETTERS[i]}`"
          autocomplete="off"
          class="min-w-0 flex-1 border rounded-xl px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          :class="correct === i ? 'border-green-400 bg-green-50/50' : 'border-gray-300'"
        />
      </div>
    </fieldset>

    <p v-if="error" role="alert" class="text-sm text-red-500">{{ error }}</p>

    <div class="flex gap-2">
      <button
        type="submit"
        :disabled="disabled"
        class="flex-1 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold px-5 py-2.5 rounded-xl transition-colors disabled:opacity-50"
      >
        {{ editing ? 'Save changes' : 'Add question' }}
      </button>
      <button
        v-if="editing"
        type="button"
        @click="$emit('cancel')"
        class="shrink-0 px-5 py-2.5 rounded-xl font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
      >
        Cancel
      </button>
    </div>
  </form>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ANSWER_MAX, LETTERS, MAX_ANSWERS, MIN_ANSWERS, QUESTION_MAX } from './useWheelSpinner.js'

const props = defineProps({
  // The question being edited, or null when adding a new one
  initial:  { type: Object, default: null },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['save', 'cancel'])

const editing = computed(() => !!props.initial)

const text    = ref('')
const answers = ref(Array(MAX_ANSWERS).fill(''))
const correct = ref(0)
const error   = ref('')
const textRef = ref(null)

// Grow the question box to fit its text
const autoGrow = () => {
  const el = textRef.value
  // Skip while hidden (e.g. the panel is closed) — it would measure 0 and collapse the box
  if (!el || el.offsetParent === null) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

const reset = (q) => {
  text.value    = q?.text ?? ''
  answers.value = Array.from({ length: MAX_ANSWERS }, (_, i) => q?.answers[i] ?? '')
  correct.value = q?.correct ?? 0
  error.value   = ''
  nextTick(autoGrow)
}

watch(() => props.initial, (q) => {
  reset(q)
  if (q) nextTick(() => textRef.value?.focus())
}, { immediate: true })

const submit = () => {
  const q = text.value.trim()
  if (!q) return fail('Please type a question.')

  // Keep only filled answers, and keep the "correct" mark pointing at the same answer
  const filled = answers.value.map((a, i) => ({ a: a.trim(), i })).filter((x) => x.a)
  if (filled.length < MIN_ANSWERS) return fail(`Please fill in at least ${MIN_ANSWERS} answers.`)

  const correctIdx = filled.findIndex((x) => x.i === correct.value)
  if (correctIdx === -1) return fail('The answer marked correct is empty — fill it in or mark another one.')

  emit('save', { text: q, answers: filled.map((x) => x.a), correct: correctIdx })
  if (!editing.value) {
    reset(null)
    textRef.value?.focus()
  }
}

const fail = (msg) => { error.value = msg }

// Clear the error as soon as the user changes something
watch([text, answers, correct], () => { error.value = '' }, { deep: true })

// Pasted newlines become spaces; resize as the text changes
watch(text, (v) => {
  if (/[\r\n]/.test(v)) text.value = v.replace(/[\r\n]+/g, ' ')
  nextTick(autoGrow)
})
// Re-measure whenever the box's width changes: window resize, layout change, or the panel being opened
let ro = null
let lastWidth = 0
onMounted(() => {
  if (typeof ResizeObserver === 'undefined' || !textRef.value) return
  ro = new ResizeObserver(([entry]) => {
    const w = entry.contentRect.width
    if (w === lastWidth) return
    lastWidth = w
    autoGrow()
  })
  ro.observe(textRef.value)
})
onBeforeUnmount(() => ro?.disconnect())
</script>
