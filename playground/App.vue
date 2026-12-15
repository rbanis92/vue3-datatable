<script setup>
import { reactive, ref } from 'vue'
import { fakeServer, rows } from './fakeServer'

const serverTable = ref(null)
const selected = ref([])
const log = ref([])
const fail = ref(false)
const clicks = ref(0)
const isDark = ref(false)

const note = (name, value) => {
  log.value.unshift(`${name}: ${value}`)
  log.value.splice(6)
}

const columns = [
  { checkbox: true },
  { data: 'id', title: 'ID' },
  { data: 'name', title: '<em>Name</em>', toggleable: false },
  { data: 'city', title: 'City' },
  { data: 'status', title: 'Status' },
  { data: 'balance', title: 'Balance', className: 'dt-right' },
  { data: 'created_at', title: 'Created' },
  { name: 'actions', title: 'Actions', orderable: false, searchable: false, toggleable: false }
]
const filters = [{ key: 'status', label: 'All statuses', options: ['active', 'inactive', 'pending'] }]
const bulkActions = [
  { key: 'activate', label: 'Activate', class: 'v3dt-button v3dt-button-primary' },
  { key: 'delete', label: 'Delete', class: 'v3dt-button v3dt-button-danger', handler: ids => note('delete', ids) }
]

const clientRows = reactive(rows.slice(0, 40).map(row => ({ ...row })))
const clientColumns = [
  { data: 'name', title: 'Name' },
  { data: 'city', title: 'City' },
  { data: 'status', title: 'Status' },
  { data: 'created_at', title: 'Created' }
]

const htmlRows = rows.slice(0, 3).map((row, index) => [
  row.name,
  ['View', 'Edit', 'Print', 'Delete'].slice(0, index + 2).map(text => `<button type="button">${text}</button>`).join(' ')
])
</script>

<template>
  <main :class="{ dark: isDark }">
    <h1>vue3-datatable</h1>
    <p>
      <label><input v-model="isDark" type="checkbox"> dark</label>
      <label><input v-model="fail" type="checkbox"> server fails</label>
      <button @click="clicks++">clicks: {{ clicks }}</button>
      selected: {{ selected.join(', ') || 'none' }}
    </p>

    <h2>Server-side</h2>
    <Vue3Datatable
      ref="serverTable"
      v-model:selected="selected"
      table-id="server"
      row-key="id"
      :columns="columns"
      :ajax="fakeServer"
      :params="{ fail }"
      :filters="filters"
      :bulk-actions="bulkActions"
      :page-length="10"
      date-filter
      column-storage="playground-columns"
      @action="note('action', JSON.stringify([$event.key, $event.ids]))"
      @error="note('error', $event.message)"
    >
      <template #cell-status="{ value }"><strong :class="value">{{ value }}</strong></template>
      <template #cell-actions="{ row }">
        <button type="button" @click="note('edit', row.id)">Edit ({{ clicks }})</button>
      </template>
      <template #toolbar-end="{ reload }">
        <button type="button" class="v3dt-button" @click="reload()">Reload</button>
      </template>
      <template #empty="{ isFiltered }">
        <strong>{{ isFiltered ? 'Nothing matches the filters' : 'No customers yet' }}</strong>
      </template>
    </Vue3Datatable>
    <pre>{{ log.join('\n') }}</pre>

    <h2>Reactive rows in the browser, with the Buttons extension</h2>
    <p>
      <button @click="clientRows.push({ ...clientRows[0], name: 'New row' })">Add</button>
      <button @click="clientRows.shift()">Remove first</button>
      <button @click="clientRows[0].status = 'changed'">Change first</button>
    </p>
    <Vue3Datatable
      :columns="clientColumns"
      :data="clientRows"
      :filters="[{ key: 'city', label: 'All cities', options: ['London', 'Dhaka', 'Oslo'] }]"
      :date-filter="{ column: 'created_at' }"
      :page-length="5"
      :options="{ order: [], layout: { topStart: { buttons: ['copy', 'csv'] } } }"
    >
      <template #cell-status="{ value }"><mark>{{ value }}</mark></template>
    </Vue3Datatable>

    <h2>HTML buttons from the server</h2>
    <Vue3Datatable
      :columns="[{ title: 'Name' }, { title: 'Actions', orderable: false }]"
      :data="htmlRows"
      normalize-row-actions
      :search="false"
      info="no-total"
    />
  </main>
</template>

<style>
body { margin: 0; font-family: system-ui, sans-serif; }
main { padding: 16px; }
main.dark { background: #0c151e; color: #d3dfeb; }
p label { margin-right: 12px; }
pre { min-height: 90px; }
.active { color: #0c984d; }
.inactive { color: #d2304a; }
</style>
