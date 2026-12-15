import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, inject, nextTick, onUnmounted, provide, reactive, ref } from 'vue'
import { mount } from '@vue/test-utils'
import Vue3Datatable, { DatatablePlugin } from '../../src'
import { cellTexts, cleanup, COLUMNS, columnTexts, createServer, mountTable, PEOPLE, settle, wait } from './helpers'

afterEach(cleanup)

const CHECK_COLUMNS = [{ checkbox: true }, ...COLUMNS]
const rowChecks = wrapper => wrapper.findAll('.v3dt-check')

describe('rows in the browser', () => {
  it('shows, pages and searches rows', async () => {
    const wrapper = mountTable({ columns: COLUMNS, data: PEOPLE, pageLength: 2, searchDelay: 0 })
    await settle()
    expect(columnTexts(wrapper, 1)).toEqual(['Ada', 'Alan'])
    expect(wrapper.find('.v3dt-info').text()).toBe('Showing 1 to 2 of 5 entries')

    await wrapper.find('.v3dt-search input').setValue('gra')
    await settle()
    expect(columnTexts(wrapper, 1)).toEqual(['Grace'])
    expect(wrapper.find('.v3dt-info').text()).toBe('Showing 1 to 1 of 1 entries (filtered from 5 total entries)')
  })

  it('follows reactive rows', async () => {
    const data = reactive(PEOPLE.slice(0, 2).map(row => ({ ...row })))
    const wrapper = mountTable({ columns: COLUMNS, data })
    data.push({ ...PEOPLE[2] })
    await settle()
    expect(columnTexts(wrapper, 1)).toEqual(['Ada', 'Alan', 'Grace'])
    data.splice(0, 1)
    await settle()
    expect(columnTexts(wrapper, 1)).toEqual(['Alan', 'Grace'])
  })

  it('goes to the last page when the current one disappears', async () => {
    const wrapper = mountTable({ columns: COLUMNS, data: PEOPLE, pageLength: 2 })
    wrapper.vm.api.page(2).draw('page')
    await nextTick()
    expect(columnTexts(wrapper, 1)).toEqual(['Margaret'])
    await wrapper.setProps({ data: PEOPLE.slice(0, 3) })
    await settle()
    expect(columnTexts(wrapper, 1)).toEqual(['Grace'])
  })

  it('filters rows with the filters and the date range', async () => {
    const wrapper = mountTable({
      columns: COLUMNS,
      data: PEOPLE,
      filters: [{ key: 'city', label: 'All cities', options: ['London', 'Paoli'] }],
      dateFilter: { column: 'born' }
    })
    await wrapper.find('.v3dt-filter').setValue('London')
    await settle()
    expect(columnTexts(wrapper, 1)).toEqual(['Ada', 'Alan'])
    expect(wrapper.emitted('filter-change')[0][0]).toEqual({ key: 'city', value: 'London', values: { city: 'London' } })

    await wrapper.findAll('input[type=date]')[0].setValue('1900-01-01')
    await settle()
    expect(columnTexts(wrapper, 1)).toEqual(['Alan'])
  })

  it('shows changes of plain rows after refresh()', async () => {
    const data = PEOPLE.map(row => ({ ...row }))
    const wrapper = mountTable({ columns: COLUMNS, data }, { slots: { 'cell-city': ({ value }) => h('i', value) } })
    data[0].name = 'Changed'
    data[0].city = 'Rome'
    wrapper.vm.refresh()
    await settle()
    expect(cellTexts(wrapper)[0]).toEqual(['1', 'Changed', 'Rome'])
  })
})

describe('toolbar', () => {
  it('sends search, length, filters and dates to the server', async () => {
    const server = createServer()
    const wrapper = mountTable({
      columns: COLUMNS,
      ajax: server.ajax,
      searchDelay: 10,
      filters: [{ key: 'kind', param: 'kind_id', options: [{ value: 1, label: 'One' }] }],
      dateFilter: true
    })
    await settle()
    expect(server.last()).toMatchObject({ kind_id: '' })
    expect(server.last()).not.toHaveProperty('from_date')

    const search = wrapper.find('.v3dt-search input')
    await search.setValue('a')
    await search.setValue('ad')
    await settle(30)
    expect(server.requests).toHaveLength(2)
    expect(server.last().search.value).toBe('ad')

    await wrapper.find('.v3dt-length select').setValue(50)
    await settle()
    expect(server.last().length).toBe(50)

    await wrapper.find('.v3dt-filter').setValue(1)
    await settle()
    expect(server.last().kind_id).toBe(1)

    await wrapper.findAll('input[type=date]')[0].setValue('2026-01-02')
    await settle()
    expect(server.last().from_date).toBe('2026-01-02')
    expect(server.requests).toHaveLength(5)
  })

  it('searches at once with Enter', async () => {
    const server = createServer()
    const wrapper = mountTable({ columns: COLUMNS, ajax: server.ajax, searchDelay: 5000 })
    await settle()
    const search = wrapper.find('.v3dt-search input')
    await search.setValue('x')
    await search.trigger('keydown', { key: 'Enter' })
    await settle()
    expect(server.last().search.value).toBe('x')
  })

  it('makes one request when v-model:filterValues and v-model:dateRange change together', async () => {
    const server = createServer()
    const wrapper = mountTable({
      columns: COLUMNS,
      ajax: server.ajax,
      dateFilter: { from: 'start_day', to: 'end_day' },
      filters: [{ key: 'kind', options: ['a'] }]
    })
    await settle()
    await wrapper.setProps({ filterValues: { kind: 'a' }, dateRange: { from: '2026-01-01', to: '2026-01-31' } })
    await settle()
    expect(server.requests).toHaveLength(2)
    expect(server.last()).toMatchObject({ kind: 'a', start_day: '2026-01-01', end_day: '2026-01-31' })
  })

  it('adds an unknown page length to the box', async () => {
    const wrapper = mountTable({ columns: COLUMNS, data: PEOPLE, pageLength: 3, lengthMenu: [2, -1] })
    await settle()
    expect(wrapper.findAll('.v3dt-length option').map(item => item.text())).toEqual(['2', '3', 'All'])
  })

  it('can hide every part', async () => {
    const wrapper = mountTable({
      columns: COLUMNS, data: PEOPLE, search: false, lengthMenu: false, columnToggle: false, info: false
    })
    await settle()
    expect(wrapper.find('.v3dt-search').exists()).toBe(false)
    expect(wrapper.find('.v3dt-length').exists()).toBe(false)
    expect(wrapper.find('.v3dt-dropdown').exists()).toBe(false)
    expect(wrapper.find('.v3dt-info').exists()).toBe(false)
    expect(wrapper.find('.v3dt-toolbar').exists()).toBe(false)
  })

  it('shows info without a total', async () => {
    const wrapper = mountTable({ columns: COLUMNS, data: PEOPLE, pageLength: 2, info: 'no-total' })
    await settle()
    expect(wrapper.find('.v3dt-info').text()).toBe('Showing 1 to 2 entries')
  })
})

describe('selection', () => {
  it('keeps the selection on other pages', async () => {
    const server = createServer()
    const wrapper = mountTable({ columns: CHECK_COLUMNS, ajax: server.ajax, rowKey: 'id', pageLength: 2 })
    await settle()
    expect(server.last().order).toEqual([])

    await rowChecks(wrapper)[0].setValue(true)
    expect(wrapper.emitted('update:selected').at(-1)[0]).toEqual([1])
    expect(wrapper.find('.v3dt-check-all').element.indeterminate).toBe(true)

    wrapper.vm.api.page(1).draw('page')
    await settle()
    await wrapper.find('.v3dt-check-all').setValue(true)
    expect(wrapper.emitted('update:selected').at(-1)[0]).toEqual([1, 3, 4])

    wrapper.vm.api.page(0).draw('page')
    await settle()
    expect(rowChecks(wrapper).map(item => item.element.checked)).toEqual([true, false])
    expect(wrapper.findAll('.v3dt-selected')).toHaveLength(1)
  })

  it('shows bulk actions and hides the filters', async () => {
    const handler = vi.fn()
    const wrapper = mountTable({
      columns: CHECK_COLUMNS,
      data: PEOPLE,
      rowKey: 'id',
      selected: [2],
      bulkActions: [
        { key: 'send', label: 'Send', handler },
        { key: 'merge', label: 'Merge', visible: ids => ids.length > 1 }
      ]
    })
    await settle()
    expect(wrapper.find('.v3dt-bulk').text()).toContain('1 selected')
    expect(wrapper.find('.v3dt-bulk').text()).not.toContain('Merge')
    expect(wrapper.find('.v3dt-search').isVisible()).toBe(false)

    await wrapper.findAll('.v3dt-bulk button')[0].trigger('click')
    expect(handler.mock.calls[0][0]).toEqual([2])
    expect(wrapper.emitted('action')[0][0]).toMatchObject({ key: 'send', ids: [2] })

    await wrapper.setProps({ selected: [] })
    expect(wrapper.find('.v3dt-bulk').exists()).toBe(false)
    expect(rowChecks(wrapper).some(item => item.element.checked)).toBe(false)
  })

  it('removes the selection as told by "clearSelectionOn"', async () => {
    const wrapper = mountTable({
      columns: CHECK_COLUMNS, data: PEOPLE, rowKey: row => `p${row.id}`, searchDelay: 0, clearSelectionOn: ['search']
    })
    await settle()
    await rowChecks(wrapper)[0].setValue(true)
    expect(wrapper.emitted('update:selected').at(-1)[0]).toEqual(['p1'])
    await wrapper.find('.v3dt-length select').setValue(10)
    expect(wrapper.emitted('update:selected')).toHaveLength(1)
    await wrapper.find('.v3dt-search input').setValue('a')
    await settle()
    expect(wrapper.emitted('update:selected').at(-1)[0]).toEqual([])
  })

  it('disables checkboxes of rows without a key', async () => {
    const wrapper = mountTable({ columns: CHECK_COLUMNS, data: [{ id: '', name: 'New', city: '' }, PEOPLE[0]], rowKey: 'id' })
    await settle()
    expect(rowChecks(wrapper).map(item => item.element.disabled)).toEqual([true, false])
  })
})

describe('columns', () => {
  const headers = wrapper => wrapper.findAll('thead th').map(item => item.text())
  const openMenu = async wrapper => {
    await wrapper.find('.v3dt-dropdown-toggle').trigger('click')
    await nextTick()
    return wrapper.findAll('.v3dt-menu-check')
  }

  it('hides a column with the menu and remembers it', async () => {
    const props = {
      columns: [
        { data: 'id', title: 'ID', toggleable: false },
        { data: 'name', title: '<b>Name</b>' },
        { data: 'city', title: 'City' }
      ],
      data: PEOPLE,
      columnStorage: 'people-columns'
    }
    const wrapper = mountTable(props)
    await settle()
    const items = await openMenu(wrapper)
    expect(items.map(item => item.text())).toEqual(['Name', 'City'])
    await items[1].find('input').setValue(false)
    expect(headers(wrapper)).toEqual(['ID', 'Name'])
    expect(wrapper.emitted('update:hiddenColumns').at(-1)[0]).toEqual(['city'])
    wrapper.unmount()
    expect(JSON.parse(localStorage.getItem('people-columns'))).toEqual(['city'])

    const next = mountTable({ ...props, columns: [{ data: 'born', title: 'Born' }, ...props.columns] })
    await settle()
    expect(headers(next)).toEqual(['Born', 'ID', 'Name'])
    next.unmount()
    expect(JSON.parse(localStorage.getItem('people-columns'))).toEqual(['city'])
  })

  it('loads and saves the choice with own functions', async () => {
    const save = vi.fn(async () => { throw new Error('No connection') })
    const onError = vi.fn()
    const wrapper = mountTable({
      columns: COLUMNS, data: PEOPLE, onError, columnStorage: { load: async () => ['name'], save }
    })
    await settle()
    expect(headers(wrapper)).toEqual(['ID', 'City'])
    expect(save).not.toHaveBeenCalled()

    wrapper.vm.api.column(2).visible(false)
    wrapper.vm.api.column(1).visible(true)
    await wait(450)
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenCalledWith(['city'])
    expect(onError.mock.calls[0][0]).toMatchObject({ source: 'columns', message: 'No connection' })
  })

  it('prefers the stored choice to the state of DataTables', async () => {
    const search = { search: '', smart: true, regex: false, caseInsensitive: true }
    const state = {
      time: Date.now(),
      start: 2,
      length: 2,
      order: [[1, 'desc']],
      search: { ...search, search: 'a' },
      columns: COLUMNS.map(() => ({ visible: false, search: { ...search } }))
    }
    const options = { stateSave: true, stateLoadCallback: () => state, stateSaveCallback: () => {} }
    const wrapper = mountTable({ columns: COLUMNS, data: PEOPLE, options, hiddenColumns: ['city'] })
    await settle()
    expect(headers(wrapper)).toEqual(['ID', 'Name'])
    expect(wrapper.find('.v3dt-search input').element.value).toBe('a')
    expect(wrapper.find('.v3dt-length select').element.value).toBe('2')
  })

  it('creates the table again for new columns, but not for equal ones', async () => {
    const wrapper = mountTable({ columns: COLUMNS, data: PEOPLE, searchDelay: 0 })
    await settle()
    await wrapper.find('.v3dt-search input').setValue('gra')
    await settle()
    const { api } = wrapper.vm
    await wrapper.setProps({ columns: COLUMNS.map(column => ({ ...column })) })
    expect(wrapper.vm.api).toBe(api)

    await wrapper.setProps({ columns: COLUMNS.slice(1) })
    await settle()
    expect(wrapper.vm.api).not.toBe(api)
    expect(wrapper.findAll('table')).toHaveLength(1)
    expect(cellTexts(wrapper)).toEqual([['Grace', 'New York']])
    expect(wrapper.emitted('update:hiddenColumns')).toBeUndefined()
  })

  it('names the cells for the cards on phones and keeps the own createdRow', async () => {
    const createdRow = vi.fn()
    const wrapper = mountTable({ columns: COLUMNS, data: PEOPLE, options: { createdRow } })
    await settle()
    expect(wrapper.findAll('tbody td')[1].attributes('data-label')).toBe('Name')
    expect(createdRow).toHaveBeenCalledTimes(5)
  })
})

describe('slots', () => {
  it('renders cells which stay reactive, see provide() and are removed', async () => {
    const removed = vi.fn()
    const Badge = defineComponent({
      props: ['value'],
      setup (props) {
        const theme = inject('theme', 'none')
        onUnmounted(removed)
        return () => h('b', `${theme}:${props.value}`)
      }
    })
    const suffix = ref('!')
    const server = createServer()
    const columns = [...COLUMNS, { name: 'actions', title: 'Actions' }]
    const Parent = defineComponent({
      setup () {
        provide('theme', 'dark')
        return () => h(Vue3Datatable, { columns, ajax: server.ajax, pageLength: 2 }, {
          'cell-name': ({ value }) => h(Badge, { value: value + suffix.value }),
          'cell-actions': ({ row }) => h('button', `Edit ${row.id}`)
        })
      }
    })
    const wrapper = mount(Parent, { attachTo: document.body })
    await settle()
    expect(cellTexts(wrapper)).toEqual([['1', 'dark:Ada!', 'London', 'Edit 1'], ['2', 'dark:Alan!', 'London', 'Edit 2']])

    suffix.value = '?'
    await nextTick()
    expect(columnTexts(wrapper, 1)).toEqual(['dark:Ada?', 'dark:Alan?'])
    expect(removed).not.toHaveBeenCalled()

    wrapper.findComponent(Vue3Datatable).vm.api.page(2).draw('page')
    await settle()
    expect(columnTexts(wrapper, 1)).toEqual(['dark:Margaret?'])
    expect(removed).toHaveBeenCalledTimes(2)
    wrapper.unmount()
    expect(removed).toHaveBeenCalledTimes(3)
  })

  it('updates a cell slot when a reactive row changes', async () => {
    const data = reactive(PEOPLE.map(row => ({ ...row })))
    const wrapper = mountTable({ columns: COLUMNS, data }, { slots: { 'cell-city': ({ value }) => h('i', value) } })
    await settle()
    data[0].city = 'Rome'
    await nextTick()
    expect(columnTexts(wrapper, 2)[0]).toBe('Rome')
  })

  it('reads nested values, also in a slot with a dot in its name', async () => {
    const wrapper = mountTable(
      { columns: [{ data: 'owner.name', title: 'Owner' }], data: [{ owner: { name: 'Ada' } }] },
      { slots: { 'cell-owner.name': ({ value }) => h('i', `<${value}>`) } }
    )
    await settle()
    expect(cellTexts(wrapper)).toEqual([['<Ada>']])
  })

  it('shows the slots for empty tables and info', async () => {
    const wrapper = mountTable({ columns: COLUMNS, data: PEOPLE, searchDelay: 0 }, {
      slots: {
        empty: ({ isFiltered, search }) => h('em', isFiltered ? `Nothing for ${search}` : 'No rows'),
        info: ({ recordsDisplay }) => `${recordsDisplay} people`
      }
    })
    await settle()
    expect(wrapper.find('.v3dt-info').text()).toBe('5 people')
    await wrapper.find('.v3dt-search input').setValue('zzz')
    await settle()
    expect(wrapper.find('td.dt-empty').text()).toBe('Nothing for zzz')
    await wrapper.setProps({ data: [] })
    await settle()
    expect(wrapper.find('td.dt-empty').text()).toBe('No rows')
  })
})

describe('row actions', () => {
  const buttons = names => names.map(name => `<button type="button" class="${name}">${name}</button>`).join(' ')
  const columns = [{ title: 'Name' }, { title: 'Actions', orderable: false }]

  it('groups HTML buttons and moves many of them to a menu', async () => {
    const data = [['a', buttons(['Edit', 'Delete'])], ['b', buttons(['Edit', 'View', 'Print', 'Delete'])], ['c', 'text']]
    const wrapper = mountTable({ columns, data, normalizeRowActions: true })
    await settle()
    const [first, second, third] = wrapper.findAll('tbody tr')
    expect(first.findAll('.v3dt-actions > button')).toHaveLength(2)
    expect(second.find('.v3dt-actions').element.firstElementChild.textContent).toBe('View')
    expect(second.findAll('.v3dt-actions-menu > button').map(item => item.text())).toEqual(['Edit', 'Print', 'Delete'])
    expect(third.find('.v3dt-actions').exists()).toBe(false)

    const toggle = second.find('.v3dt-actions-toggle')
    const menu = second.find('.v3dt-actions-menu').element
    await toggle.trigger('click')
    expect(menu.hidden).toBe(false)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(menu.hidden).toBe(true)
  })

  it('does nothing without the prop', async () => {
    const wrapper = mountTable({ columns, data: [['a', buttons(['Edit', 'Delete'])]] })
    await settle()
    expect(wrapper.find('.v3dt-actions').exists()).toBe(false)
  })
})

describe('plugin and life cycle', () => {
  it('uses the values of the plugin', async () => {
    const fetch = vi.fn(async () => ({ ok: true, status: 200, text: async () => '[]' }))
    vi.stubGlobal('fetch', fetch)
    const defaults = { pageLength: 10, search: false, text: { show: 'Zeige' }, ajax: { method: 'POST', headers: { a: '1' } } }
    const wrapper = mountTable(
      { columns: COLUMNS, ajax: { url: '/people', headers: { b: '2' } }, text: { entries: 'Zeilen' } },
      { global: { plugins: [[DatatablePlugin, { defaults }]] } }
    )
    await settle()
    expect(wrapper.find('.v3dt-length').text()).toMatch(/^Zeige[\s\S]*Zeilen$/)
    expect(wrapper.find('.v3dt-search').exists()).toBe(false)
    expect(fetch.mock.calls[0][0]).toBe('/people')
    expect(fetch.mock.calls[0][1]).toMatchObject({ method: 'POST', headers: { a: '1', b: '2' } })
  })

  it('gives plugin headers to a table with rows in the browser without loading anything', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const defaults = { ajax: { method: 'POST' } }
    const wrapper = mountTable({ columns: COLUMNS, data: PEOPLE }, { global: { plugins: [[DatatablePlugin, { defaults }]] } })
    await settle()
    expect(cellTexts(wrapper)).toHaveLength(5)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('gives the API and cleans up', async () => {
    const wrapper = mountTable({ columns: COLUMNS, data: PEOPLE, tableId: 'people' })
    await settle()
    const [api] = wrapper.emitted('ready')[0]
    expect(api).toBe(wrapper.vm.api)
    expect(api.table().node().id).toBe('people')
    expect(api.rows().count()).toBe(5)
    wrapper.unmount()
    expect(document.querySelector('table')).toBeNull()
    expect(wrapper.emitted('update:hiddenColumns')).toBeUndefined()
  })

  it('passes features of extensions in "options.layout"', async () => {
    const element = document.createElement('p')
    element.textContent = 'extension'
    const wrapper = mountTable({ columns: COLUMNS, data: PEOPLE, options: { layout: { topStart: () => element } } })
    await settle()
    expect(wrapper.find('.dt-container').text()).toContain('extension')
    expect(wrapper.find('.dt-paging').exists()).toBe(true)
  })
})
