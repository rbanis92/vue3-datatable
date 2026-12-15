<script setup>
import { ref, watchEffect } from 'vue'
import Examples from './Examples.vue'
import States from './States.vue'

const params = new URLSearchParams(location.search)
const page = ref(params.get('page') || 'examples')
const theme = ref(params.get('theme') || 'light')

watchEffect(() => {
  history.replaceState(null, '', `?page=${page.value}&theme=${theme.value}`)
  document.body.className = theme.value
})
</script>

<template>
  <main class="page">
    <header class="page-header">
      <h1>vue3-datatable</h1>
      <div class="controls">
        <select v-model="page" aria-label="Page">
          <option value="examples">Examples</option>
          <option value="states">States</option>
        </select>
        <select v-model="theme" aria-label="Theme">
          <option value="light">Light</option>
          <option value="dark">Dark</option>
          <option value="custom">Custom variables</option>
        </select>
      </div>
    </header>

    <Examples v-if="page === 'examples'" />
    <States v-else />
  </main>
</template>

<style>
body { margin: 0; background: #f6f7f9; color: #24415e; font-family: system-ui, sans-serif; }
body.dark { background: #0c151e; color: #d3dfeb; color-scheme: dark; }

/* the "Custom variables" theme: this is all it takes */
.custom .v3dt {
  --v3dt-primary: #7c3aed;
  --v3dt-primary-soft: #f3e8ff;
  --v3dt-header-background: #faf5ff;
  --v3dt-hover-background: #fdfaff;
  --v3dt-border: #e9d5ff;
  --v3dt-radius: 2px;
}

.page { max-width: 1040px; margin: 0 auto; padding: 24px 16px 200px; }
.page-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 8px 0; font-size: .85rem; }
h1 { margin: 0; font-size: 1.5rem; }
h2 { margin: 32px 0 8px; font-size: 1rem; font-weight: 600; }
pre { margin: 8px 0 0; font-size: .8rem; opacity: .75; white-space: pre-wrap; }

.badge { padding: 2px 8px; border-radius: 99px; background: #8882; font-size: .75rem; font-weight: 600; }
.badge.active { color: #0c984d; }
.badge.inactive { color: #d2304a; }
</style>
