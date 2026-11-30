<template>
  <!--
    Phone/tablet: one column — setup, wheel, participants.
    Desktop (lg): wheel on the left, setup + participants on the right.
  -->
  <div class="grid gap-6 lg:gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr]">

    <!-- Setup -->
    <section class="space-y-4 lg:col-start-2 lg:row-start-1">
      <div class="space-y-1.5">
        <label for="wheel-title" class="text-xs font-bold uppercase tracking-widest text-gray-400">
          Title
        </label>
        <textarea
          id="wheel-title"
          ref="titleRef"
          v-model="title"
          rows="1"
          placeholder="What are we deciding? e.g. Who buys lunch?"
          :maxlength="TITLE_MAX"
          :disabled="spinning"
          @keydown.enter.prevent
          class="block w-full resize-none overflow-hidden border border-gray-300 rounded-xl px-3 py-2.5 text-base font-semibold leading-snug break-words focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-50"
        />
        <p
          class="text-right text-xs tabular-nums"
          :class="title.length >= TITLE_MAX ? 'text-red-500 font-semibold' : 'text-gray-400'"
        >
          {{ title.length }} / {{ TITLE_MAX }}
        </p>
      </div>

      <form class="flex gap-2" @submit.prevent="addItem">
        <label for="new-name" class="sr-only">Name</label>
        <input
          id="new-name"
          v-model="inputName"
          type="text"
          placeholder="Enter a name"
          maxlength="30"
          enterkeyhint="done"
          autocomplete="off"
          class="min-w-0 flex-1 border border-gray-300 rounded-xl px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        <button
          type="submit"
          class="shrink-0 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold px-5 py-2.5 rounded-xl transition-colors"
        >
          Add
        </button>
      </form>
    </section>

    <!-- Wheel -->
    <section class="space-y-5 lg:col-start-1 lg:row-start-1 lg:row-span-2">
      <h2
        v-if="displayTitle"
        class="text-center font-bold text-gray-800 break-words"
        :class="displayTitle.length > 80 ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl'"
      >
        {{ displayTitle }}
      </h2>

      <div class="mx-auto w-full max-w-[min(100%,32rem,70dvh)]">
        <template v-if="items.length >= 2">
          <div
            aria-hidden="true"
            class="mx-auto w-0 h-0 border-l-[10px] border-r-[10px] border-t-[22px] sm:border-l-[12px] sm:border-r-[12px] sm:border-t-[26px] border-l-transparent border-r-transparent border-t-gray-800"
          />
          <canvas
            ref="canvasRef"
            role="img"
            :aria-label="`Wheel with ${items.length} names`"
            class="block w-full aspect-square rounded-full shadow-xl"
          />
        </template>

        <div
          v-else
          class="mt-[22px] sm:mt-[26px] aspect-square rounded-full border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-2 p-8 text-center"
        >
          <span class="text-6xl">🎡</span>
          <p class="text-sm text-gray-400">Add at least 2 names to spin the wheel</p>
        </div>
      </div>

      <div class="mx-auto w-full max-w-sm space-y-4">
        <button
          v-if="items.length >= 2"
          @click="spin"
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

        <Transition name="pop">
          <div
            v-if="winner"
            role="status"
            class="rounded-2xl bg-gradient-to-r from-yellow-400 to-orange-400 px-5 py-4 text-white shadow-lg text-center"
          >
            <p
              class="opacity-90 mb-1 break-words"
              :class="displayTitle.length > 40
                ? 'text-sm font-semibold leading-snug'
                : 'text-xs font-bold uppercase tracking-widest'"
            >
              🎉 {{ displayTitle || 'Winner' }}
            </p>
            <p class="text-2xl font-bold break-words">{{ winner }}</p>
          </div>
        </Transition>
      </div>
    </section>

    <!-- Participants -->
    <section v-if="items.length > 0" class="space-y-2 lg:col-start-2 lg:row-start-2">
      <div class="flex items-center justify-between">
        <p class="text-sm font-semibold text-gray-500">Participants ({{ items.length }})</p>
        <button
          @click="clearAll"
          :disabled="spinning"
          class="text-xs text-red-400 hover:text-red-600 font-semibold transition-colors py-2 disabled:opacity-40"
        >
          Clear all
        </button>
      </div>
      <ul class="space-y-2 lg:max-h-[50dvh] lg:overflow-y-auto lg:pr-1">
        <li
          v-for="(item, i) in items"
          :key="i"
          class="flex items-center justify-between gap-2 bg-gray-50 rounded-xl pl-4 pr-1 py-1"
        >
          <div class="flex min-w-0 items-center gap-3 py-1.5">
            <span class="w-3 h-3 rounded-full shrink-0" :style="{ background: segmentColor(i) }" />
            <span class="min-w-0 text-sm font-medium text-gray-700 break-words">{{ item }}</span>
          </div>
          <button
            @click="removeItem(i)"
            :disabled="spinning"
            :aria-label="`Remove ${item}`"
            class="shrink-0 grid place-items-center w-10 h-10 rounded-lg text-xl leading-none text-gray-300 hover:text-red-400 hover:bg-red-50 transition-colors disabled:opacity-40"
          >
            ×
          </button>
        </li>
      </ul>
    </section>

  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useWheelSpinner } from './useWheelSpinner.js'
import { segmentColor } from './wheelDraw.js'

const TITLE_MAX = 500

const { canvasRef, title, items, inputName, spinning, winner, spin, addItem, removeItem, clearAll } = useWheelSpinner()

const displayTitle = computed(() => title.value.trim())

// Grow the title box to fit its text (titles are single-line, so pasted newlines become spaces)
const titleRef = ref(null)
const autoGrow = () => {
  const el = titleRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}
watch(title, (v) => {
  if (/[\r\n]/.test(v)) title.value = v.replace(/[\r\n]+/g, ' ')
  nextTick(autoGrow)
})
onMounted(() => {
  autoGrow()
  window.addEventListener('resize', autoGrow)
})
onBeforeUnmount(() => window.removeEventListener('resize', autoGrow))
</script>

<style scoped>
.pop-enter-active { animation: pop 0.35s ease; }
@keyframes pop {
  0%   { transform: scale(0.75); opacity: 0; }
  65%  { transform: scale(1.05); }
  100% { transform: scale(1);    opacity: 1; }
}
</style>
