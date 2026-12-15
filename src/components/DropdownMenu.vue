<script setup>
import { nextTick, onBeforeUnmount, ref } from 'vue'
import { onLeaveMenu, placeMenu } from '../menu'

defineProps({
  label: { type: String, required: true }
})

const button = ref(null)
const menu = ref(null)
const isOpen = ref(false)
let removeListeners = null

async function open () {
  isOpen.value = true
  await nextTick()
  if (!menu.value) return
  placeMenu(menu.value, button.value)
  removeListeners = onLeaveMenu(menu.value, button.value, close)
}

function close () {
  isOpen.value = false
  if (removeListeners) removeListeners()
  removeListeners = null
}

onBeforeUnmount(close)
</script>

<template>
  <div class="v3dt-dropdown">
    <button
      ref="button"
      type="button"
      class="v3dt-control v3dt-dropdown-toggle"
      :title="label"
      :aria-label="label"
      :aria-expanded="isOpen ? 'true' : 'false'"
      aria-haspopup="true"
      @click="isOpen ? close() : open()"
    >
      <slot name="button" />
    </button>
    <div v-if="isOpen" ref="menu" class="v3dt-menu" role="group" :aria-label="label">
      <slot />
    </div>
  </div>
</template>
