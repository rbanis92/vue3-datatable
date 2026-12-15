<script setup>
import { reactive, ref } from 'vue'
import { columns, fakeServer, rows } from './fakeServer'

const copyRows = count => rows.slice(0, count).map(row => ({ ...row }))

// server-side
const fail = ref(false)
const filterValues = ref({})
const dateRange = ref({})
const lastError = ref('')
const filters = [{ key: 'status', label: 'All statuses', options: ['active', 'inactive', 'pending'] }]

// selection
const selected = ref([2, 3])
const lastAction = ref('')
const bulkActions = [
  { key: 'activate', label: 'Activate', class: 'v3dt-button v3dt-button-primary' },
  { key: 'delete', label: 'Delete', class: 'v3dt-button v3dt-button-danger' }
]

// cell slots and reactive rows
const clicks = ref(0)
const reactiveRows = reactive(copyRows(12))
const slotColumns = [...columns, { name: 'actions', title: 'Actions', orderable: false, searchable: false, toggleable: false }]

// toolbar slots
const onlyActive = ref(false)

// row actions
const buttons = ['View', 'Edit', 'Print', 'Delete']
const htmlRows = rows.slice(0, 3).map((row, index) => [
  row.name,
  buttons.slice(0, index + 2).map(text => `<button type="button">${text}</button>`).join(' ')
])
</script>

<template>
  <div>
    <section>
      <h2>Basic, rows in the browser</h2>
      <Vue3Datatable :columns="columns" :data="rows" :page-length="5" :length-menu="[5, 10, 25]" />
    </section>

    <section>
      <h2>Server-side: filter, date range, remembered columns</h2>
      <p class="controls">
        <label><input v-model="fail" type="checkbox"> the server fails</label>
      </p>
      <Vue3Datatable
        v-model:filter-values="filterValues"
        v-model:date-range="dateRange"
        :columns="columns"
        :ajax="fakeServer"
        :params="{ fail }"
        :filters="filters"
        :page-length="10"
        date-filter
        column-storage="playground-columns"
        @draw="lastError = ''"
        @error="lastError = $event.message"
      />
      <pre>filters: {{ JSON.stringify(filterValues) }}  dates: {{ JSON.stringify(dateRange) }}  error: {{ lastError || 'none' }}</pre>
    </section>

    <section>
      <h2>Selection and bulk actions</h2>
      <Vue3Datatable
        v-model:selected="selected"
        :columns="[{ checkbox: true }, ...columns]"
        :data="rows"
        :bulk-actions="bulkActions"
        :page-length="5"
        row-key="id"
        @action="lastAction = `${$event.key} ${$event.ids.join(', ')}`"
      />
      <pre>v-model:selected: {{ selected.join(', ') || 'none' }}  last action: {{ lastAction || 'none' }}</pre>
    </section>

    <section>
      <h2>Cell slots and reactive rows</h2>
      <p class="controls">
        <button type="button" @click="reactiveRows.unshift({ ...rows[0], id: Date.now(), name: 'New row' })">Add</button>
        <button type="button" @click="reactiveRows.shift()">Remove first</button>
        <button type="button" :disabled="!reactiveRows.length" @click="reactiveRows[0].status = 'inactive'">Deactivate first</button>
      </p>
      <Vue3Datatable :columns="slotColumns" :data="reactiveRows" :page-length="5" :options="{ order: [] }">
        <template #cell-status="{ value }"><span class="badge" :class="value">{{ value }}</span></template>
        <template #cell-actions="{ row }">
          <button type="button" :title="row.name" @click="clicks++">Clicked {{ clicks }}</button>
        </template>
      </Vue3Datatable>
    </section>

    <section>
      <h2>Toolbar slots</h2>
      <Vue3Datatable
        :columns="columns"
        :ajax="fakeServer"
        :params="{ status: onlyActive ? 'active' : '' }"
        :page-length="5"
      >
        <template #filters>
          <label><input v-model="onlyActive" type="checkbox"> only active</label>
        </template>
        <template #toolbar-end="{ reload }">
          <button type="button" class="v3dt-button" @click="reload()">Reload</button>
        </template>
      </Vue3Datatable>
    </section>

    <section>
      <h2>DataTables extension: Buttons</h2>
      <Vue3Datatable
        :columns="columns"
        :data="rows"
        :page-length="5"
        :options="{ layout: { topStart: { buttons: ['copy', 'csv'] } } }"
      />
    </section>

    <section>
      <h2>HTML buttons from the server, grouped with normalize-row-actions</h2>
      <Vue3Datatable
        :columns="[{ title: 'Name' }, { title: 'Actions', orderable: false }]"
        :data="htmlRows"
        :search="false"
        normalize-row-actions
      />
    </section>
  </div>
</template>
