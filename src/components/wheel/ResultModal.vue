<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="question"
        class="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 p-3 sm:p-6"
        @click.self="$emit('close')"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="result-question"
          class="modal-panel w-full max-w-4xl max-h-[94dvh] overflow-y-auto rounded-3xl bg-white p-6 sm:p-10 shadow-2xl"
        >
          <div class="flex items-start justify-between gap-3 mb-3">
            <div class="flex min-w-0 items-center gap-2">
              <span
                class="shrink-0 rounded-lg px-3 py-1.5 text-sm sm:text-base font-bold text-white"
                :style="{ background: color }"
              >
                Q{{ number }}
              </span>
              <span v-if="quizTitle" class="min-w-0 truncate py-0.5 text-sm sm:text-base leading-relaxed font-semibold text-gray-400">
                {{ quizTitle }}
              </span>
            </div>
            <button
              @click="$emit('close')"
              aria-label="Close"
              class="shrink-0 -mr-2 -mt-1 grid place-items-center w-10 h-10 rounded-lg text-2xl leading-none text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            >
              ×
            </button>
          </div>

          <h2 id="result-question" class="text-2xl sm:text-4xl font-bold text-gray-800 leading-relaxed break-words whitespace-pre-line">
            {{ question.text }}
          </h2>

          <div
            v-if="lucky"
            ref="luckyBox"
            tabindex="-1"
            class="mt-6 sm:mt-8 rounded-2xl bg-amber-50 px-5 py-8 text-center focus:outline-none"
          >
            <p class="text-6xl sm:text-7xl">🎁</p>
            <p class="mt-3 text-2xl sm:text-4xl leading-relaxed font-bold text-amber-700 break-words">
              {{ question.answers[0] || 'Lucky!' }}
            </p>
          </div>

          <ul v-else class="mt-6 sm:mt-8 space-y-3">
            <li v-for="(answer, i) in question.answers" :key="i">
              <button
                :ref="(el) => { if (i === 0) firstAnswer = el }"
                @click="choose(i)"
                :disabled="picked !== null"
                class="w-full flex items-center gap-4 rounded-2xl border-2 px-4 py-4 sm:py-5 text-left transition-colors"
                :class="answerClass(i)"
              >
                <span
                  class="shrink-0 grid place-items-center w-10 h-10 sm:w-12 sm:h-12 rounded-xl text-base sm:text-xl font-bold"
                  :class="letterClass(i)"
                >
                  {{ picked !== null && i === question.correct ? '✓' : picked === i ? '✕' : LETTERS[i] }}
                </span>
                <span class="min-w-0 text-lg sm:text-2xl leading-relaxed font-medium break-words">{{ answer }}</span>
              </button>
            </li>
          </ul>

          <Transition name="pop">
            <p
              v-if="picked !== null"
              role="status"
              class="mt-5 rounded-2xl px-5 py-4 text-center text-lg sm:text-2xl font-bold break-words"
              :class="isCorrect ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'"
            >
              <template v-if="isCorrect">🎉 Correct!</template>
              <template v-else>
                Not quite — the answer is {{ LETTERS[question.correct] }}. {{ question.answers[question.correct] }}
              </template>
            </p>
          </Transition>

          <div class="mt-6 sm:mt-8 flex flex-wrap gap-3">
            <button
              @click="$emit('spin-again')"
              class="basis-full sm:basis-0 flex-1 py-4 rounded-2xl text-lg font-bold text-white bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 transition-all"
            >
              Spin again
            </button>
            <button
              @click="$emit('remove')"
              class="flex-1 sm:flex-none px-6 py-4 rounded-2xl text-lg font-semibold text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
            >
              {{ lucky ? 'Remove from wheel' : 'Remove this Question' }}
            </button>
            <button
              @click="$emit('close')"
              class="flex-1 sm:flex-none px-6 py-4 rounded-2xl text-lg font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { LETTERS, isLucky } from './useWheelSpinner.js'
import { playReveal, playSorry } from './wheelAudio.js'
import { celebrate } from './celebrate.js'

const props = defineProps({
  question:  { type: Object, default: null },
  number:    { type: Number, default: 0 },
  color:     { type: String, default: '#4D96FF' },
  quizTitle: { type: String, default: '' },
})
const emit = defineEmits(['close', 'remove', 'spin-again'])

const picked      = ref(null)
const firstAnswer = ref(null)
const luckyBox    = ref(null)
const lucky       = computed(() => !!props.question && isLucky(props.question))
const isCorrect   = computed(() => picked.value === props.question?.correct)

const choose = (i) => {
  if (picked.value !== null) return
  picked.value = i
  if (i === props.question.correct) celebrate()
  else playSorry()
}

const answerClass = (i) => {
  if (picked.value === null) return 'border-gray-200 bg-white text-gray-700 hover:border-blue-400 hover:bg-blue-50'
  if (i === props.question.correct) return 'border-green-500 bg-green-50 text-green-800'
  if (i === picked.value) return 'border-red-400 bg-red-50 text-red-700'
  return 'border-gray-100 bg-white text-gray-400'
}

const letterClass = (i) => {
  if (picked.value === null) return 'bg-gray-100 text-gray-500'
  if (i === props.question.correct) return 'bg-green-500 text-white'
  if (i === picked.value) return 'bg-red-500 text-white'
  return 'bg-gray-50 text-gray-300'
}

const onKey = (e) => { if (e.key === 'Escape') emit('close') }

// Reset for each new question; lock page scroll and listen for Escape while open
watch(() => props.question?.id, (id) => {
  picked.value = null
  if (id) {
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    if (lucky.value) celebrate()
    else playReveal()
    nextTick(() => (lucky.value ? luckyBox.value : firstAnswer.value)?.focus())
  } else {
    document.body.style.overflow = ''
    window.removeEventListener('keydown', onKey)
  }
})
onBeforeUnmount(() => {
  document.body.style.overflow = ''
  window.removeEventListener('keydown', onKey)
})
</script>

<style scoped>
.modal-enter-active, .modal-leave-active { transition: opacity 0.2s ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; }
.modal-enter-active .modal-panel { animation: pop 0.35s ease; }

.pop-enter-active { animation: pop 0.35s ease; }
@keyframes pop {
  0%   { transform: scale(0.85); opacity: 0; }
  65%  { transform: scale(1.03); }
  100% { transform: scale(1);    opacity: 1; }
}
</style>
