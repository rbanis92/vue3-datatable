import { createApp, h, ref } from 'vue'
import Vue3Datatable, { DatatablePlugin } from 'vue3-datatable3'
import type { DatatableColumn, DatatableFilter, DatatableProps } from 'vue3-datatable3'

const columns: DatatableColumn[] = [
  { checkbox: true },
  { data: 'name', title: 'Name', label: 'Customer', orderable: false },
  { data: 'total', render: (value: number) => value.toFixed(2) },
  { name: 'actions', toggleable: false }
]
const filters: DatatableFilter[] = [{ key: 'status', options: ['paid', { value: 1, label: 'One' }] }]

const props: DatatableProps = {
  columns,
  filters,
  ajax: { url: '/api', method: 'POST', submitAs: 'json', headers: () => ({ 'X-Token': 'a' }) },
  options: { order: [[1, 'asc']], stateSave: true, layout: { topStart: 'pageLength' } },
  info: 'no-total',
  columnStorage: { load: async () => ['name'], save: hidden => { hidden.map(name => name.trim()) } }
}

h(Vue3Datatable, {
  ...props,
  onReady: api => { api.page.len() },
  onAction: ({ key, ids }) => { key.trim(); ids.length }
}, { 'cell-name': ({ row, value }: { row: any, value: any }) => h('b', [row.id, value]) })

const table = ref<InstanceType<typeof Vue3Datatable> | null>(null)
table.value?.reload({ resetPaging: true })
table.value?.api?.rows().count()

createApp({}).use(DatatablePlugin, { defaults: { pageLength: 50, ajax: { headers: { a: 'b' } } } })

// @ts-expect-error unknown value
const wrong: DatatableProps = { info: 'something' }
void wrong
