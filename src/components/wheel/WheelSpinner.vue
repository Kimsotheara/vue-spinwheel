<template>
  <!--
    Phone/tablet: one column — setup, wheel, questions.
    Desktop (lg): wheel on the left, setup + questions on the right.
  -->
  <!-- While spinning (and while the result is open) only the wheel is shown, full width. -->
  <div
    class="grid grid-cols-1 gap-6 lg:gap-10"
    :class="wheelOnly ? '' : 'lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[auto_1fr]'"
  >

    <!-- Setup -->
    <section v-show="!wheelOnly" ref="setupRef" class="space-y-5 lg:col-start-2 lg:row-start-1 scroll-mt-4">
      <div class="space-y-1.5">
        <label for="quiz-title" class="text-xs font-bold uppercase tracking-widest text-gray-400">
          Quiz name
        </label>
        <input
          id="quiz-title"
          v-model="title"
          type="text"
          placeholder="e.g. Friday Team Quiz"
          :maxlength="TITLE_MAX"
          :disabled="spinning"
          autocomplete="off"
          class="w-full border border-gray-300 rounded-xl px-3 py-2.5 text-base font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-50"
        />
      </div>

      <div class="rounded-2xl bg-gray-50 p-4">
        <QuestionForm
          :initial="editingQuestion"
          :disabled="spinning"
          @save="onSave"
          @cancel="editingId = null"
        />
      </div>
    </section>

    <!-- Wheel -->
    <section class="space-y-5 lg:col-start-1 lg:row-start-1 lg:row-span-2">
      <h2
        v-if="displayTitle"
        class="text-center text-xl sm:text-2xl leading-relaxed font-bold text-gray-800 break-words"
      >
        {{ displayTitle }}
      </h2>

      <div
        class="mx-auto w-full transition-[max-width] duration-500"
        :class="wheelOnly ? 'max-w-[min(100%,52rem,calc(100dvh-13rem))]' : 'max-w-[min(100%,40rem,calc(100dvh-10rem))]'"
      >
        <template v-if="remaining.length >= 1">
          <div
            aria-hidden="true"
            class="mx-auto w-0 h-0 border-l-[10px] border-r-[10px] border-t-[22px] sm:border-l-[12px] sm:border-r-[12px] sm:border-t-[26px] border-l-transparent border-r-transparent border-t-gray-800"
          />
          <canvas
            ref="canvasRef"
            role="img"
            :aria-label="`Wheel with ${remaining.length} questions left`"
            class="block w-full aspect-square rounded-full shadow-xl"
          />
        </template>

        <div
          v-else
          class="mt-[22px] sm:mt-[26px] aspect-square rounded-full border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-2 p-8 text-center"
        >
          <template v-if="questions.length > 0">
            <span class="text-6xl">🎉</span>
            <p class="text-sm text-gray-500 font-semibold">All {{ questions.length }} questions have been asked</p>
            <button
              @click="resetUsed"
              class="mt-1 px-4 py-2 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 transition-all"
            >
              Reset wheel
            </button>
          </template>
          <template v-else>
            <span class="text-6xl">🎡</span>
            <p class="text-sm text-gray-400">Add a question to spin the wheel</p>
            <button
              @click="onLoadDefaults"
              class="mt-1 px-4 py-2 rounded-xl text-sm font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors"
            >
              Load default questions
            </button>
            <button
              v-if="!panelOpen"
              @click="panelOpen = true"
              class="mt-1 px-4 py-2 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 transition-all"
            >
              Add questions
            </button>
          </template>
        </div>
      </div>

      <div class="mx-auto w-full max-w-sm">
        <button
          v-if="remaining.length >= 1"
          @click="startSpin"
          :disabled="spinning"
          :class="[
            'w-full py-3 rounded-xl font-bold text-base transition-all',
            spinning
              ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
              : 'bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white shadow-sm',
          ]"
        >
          {{ spinning ? 'Spinning…' : 'Spin!' }}
        </button>
        <button
          v-if="!focusMode"
          @click="panelOpen = !panelOpen"
          :aria-expanded="panelOpen"
          class="mt-3 w-full py-2.5 rounded-xl text-sm font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
        >
          {{ panelOpen ? 'Hide questions' : 'Manage questions' }}
        </button>
      </div>
    </section>

    <!-- Questions -->
    <section v-if="questions.length > 0" v-show="!wheelOnly" class="space-y-2 lg:col-start-2 lg:row-start-2">
      <div class="flex items-center justify-between">
        <p class="text-sm font-semibold text-gray-500">
          Questions ({{ questions.length }})
          <span v-if="usedCount" class="font-normal text-gray-400">· {{ remaining.length }} left on wheel</span>
        </p>
        <div class="flex gap-3">
          <button
            @click="onLoadDefaults"
            :disabled="spinning"
            class="text-xs text-blue-500 hover:text-blue-700 font-semibold transition-colors py-2 disabled:opacity-40"
          >
            Load defaults
          </button>
          <button
            v-if="usedCount"
            @click="resetUsed"
            :disabled="spinning"
            class="text-xs text-blue-500 hover:text-blue-700 font-semibold transition-colors py-2 disabled:opacity-40"
          >
            Reset wheel
          </button>
          <button
            @click="onClearAll"
            :disabled="spinning"
            class="text-xs text-red-400 hover:text-red-600 font-semibold transition-colors py-2 disabled:opacity-40"
          >
            Clear all
          </button>
        </div>
      </div>
      <ul class="space-y-2 lg:max-h-[50dvh] lg:overflow-y-auto lg:pr-1">
        <li
          v-for="(q, i) in questions"
          :key="q.id"
          class="flex items-start gap-3 rounded-xl pl-3 pr-1 py-2 transition-colors"
          :class="[q.id === editingId ? 'bg-blue-50 ring-2 ring-blue-400' : 'bg-gray-50', q.used && 'opacity-50']"
        >
          <span
            class="mt-1 shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-white"
            :style="{ background: segmentColor(i) }"
          >
            Q{{ i + 1 }}
          </span>
          <div class="min-w-0 flex-1 py-1">
            <p class="text-sm leading-relaxed font-medium text-gray-800 break-words line-clamp-2">{{ q.text }}</p>
            <p class="mt-0.5 text-xs leading-relaxed text-gray-400 break-words">
              <span v-if="q.used" class="font-semibold text-gray-500">Removed · </span>
              <span v-if="isLucky(q)" class="text-amber-600">🎁 Lucky slice<template v-if="q.answers[0]"> · {{ q.answers[0] }}</template></span>
              <template v-else>{{ q.answers.length }} answers · <span class="text-green-600">✓ {{ q.answers[q.correct] }}</span></template>
            </p>
          </div>
          <div class="flex shrink-0">
            <button
              @click="startEdit(q.id)"
              :disabled="spinning"
              :aria-label="`Edit question ${i + 1}`"
              class="grid place-items-center w-10 h-10 rounded-lg text-base text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors disabled:opacity-40"
            >
              ✎
            </button>
            <button
              @click="onRemove(q.id)"
              :disabled="spinning"
              :aria-label="`Remove question ${i + 1}`"
              class="grid place-items-center w-10 h-10 rounded-lg text-xl leading-none text-gray-300 hover:text-red-400 hover:bg-red-50 transition-colors disabled:opacity-40"
            >
              ×
            </button>
          </div>
        </li>
      </ul>
    </section>

    <ResultModal
      :question="resultQuestion"
      :number="resultIndex + 1"
      :color="segmentColor(resultIndex)"
      :quiz-title="displayTitle"
      @close="closeResult"
      @remove="removeResult"
      @spin-again="spinAgain"
    />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { TITLE_MAX, isLucky, useWheelSpinner } from './useWheelSpinner.js'
import { segmentColor } from './wheelDraw.js'
import QuestionForm from './QuestionForm.vue'
import ResultModal from './ResultModal.vue'

const {
  canvasRef, title, questions, remaining, usedCount, spinning,
  resultIndex, resultQuestion, closeResult, removeResult,
  spin, addQuestion, updateQuestion, removeQuestion, clearAll, resetUsed, loadDefaults,
} = useWheelSpinner()

const displayTitle = computed(() => title.value.trim())

// Hide the setup form and question list while the wheel spins and the result is showing.
const focusMode = computed(() => spinning.value || resultQuestion.value !== null)

// The setup form and question list stay hidden until the user opens them.
const panelOpen = ref(false)
const wheelOnly = computed(() => focusMode.value || !panelOpen.value)

// Editing
const setupRef        = ref(null)
const editingId       = ref(null)
const editingQuestion = computed(() => questions.value.find((q) => q.id === editingId.value) ?? null)

const startEdit = (id) => {
  editingId.value = id
  setupRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const onSave = (q) => {
  if (editingId.value) {
    updateQuestion(editingId.value, q)
    editingId.value = null
  } else {
    addQuestion(q)
  }
}

const onRemove = (id) => {
  if (id === editingId.value) editingId.value = null
  removeQuestion(id)
}

const onClearAll = () => {
  editingId.value = null
  clearAll()
}

const onLoadDefaults = () => {
  editingId.value = null
  loadDefaults()
}

// Spinning
const startSpin = () => {
  editingId.value = null
  spin()
}

const spinAgain = () => {
  closeResult() // the question stays on the wheel unless the user removed it
  startSpin()
}
</script>
