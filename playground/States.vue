<!-- Every state of the table, to check the styles in all themes and at phone width -->
<script setup>
import { columns, rows } from './fakeServer'

const few = rows.slice(0, 3)
const longText = 'A very long text which does not fit into one line of the cell and has to wrap or scroll without breaking the page'

const states = [
  { key: 'loading', props: { ajax: () => new Promise(() => {}) } },
  { key: 'request failed', props: { ajax: () => Promise.reject(new Error('The fake server is down')), onError: () => {} } },
  { key: 'empty', props: { data: [] } },
  { key: 'empty, with a slot', props: { data: [] }, empty: 'No customers yet' },
  {
    key: 'nothing matches',
    props: { data: few, filters: [{ key: 'city', label: 'All cities', options: ['Paris'] }], filterValues: { city: 'Paris' } }
  },
  { key: 'one page', props: { data: few } },
  { key: 'many pages', props: { data: rows, pageLength: 3, lengthMenu: [3, 10] } },
  {
    key: 'selected rows',
    props: {
      data: few,
      columns: [{ checkbox: true }, ...columns],
      rowKey: 'id',
      selected: [1, 3],
      bulkActions: [{ key: 'delete', label: 'Delete', class: 'v3dt-button v3dt-button-danger' }]
    }
  },
  { key: 'no toolbar', props: { data: few, search: false, lengthMenu: false, columnToggle: false } },
  { key: 'info without total', props: { data: few, info: 'no-total' } },
  { key: 'no info', props: { data: few, info: false } },
  { key: 'own texts', props: { data: few, text: { show: 'Vis', entries: 'rader', search: 'Søk...', columns: 'Kolonner', info: '{start}-{end} av {total}' } } },
  { key: 'long text', props: { data: [{ ...rows[0], name: longText, city: longText.replaceAll(' ', '') }] } }
]
</script>

<template>
  <div>
    <section v-for="state in states" :key="state.key">
      <h2>{{ state.key }}</h2>
      <Vue3Datatable :columns="columns" v-bind="state.props">
        <template v-if="state.empty" #empty><strong>{{ state.empty }}</strong></template>
      </Vue3Datatable>
    </section>
  </div>
</template>
