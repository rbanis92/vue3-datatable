import { markRaw, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import DataTable from 'datatables.net'
import { columnKey, columnLabel, createError, isSame, snapshot, toRows } from '../helpers'
import { normalizeRowActions } from '../rowActions'
import { PAGE_CHECKBOX, ROW_CHECKBOX } from './useSelection'

const FILTER_NAME = 'v3dt-filters'
/** Own fields of a column, DataTables does not know them */
const COLUMN_FIELDS = ['label', 'toggleable', 'checkbox']

/**
 * Creates the DataTables instance and keeps it up to date with the props.
 * DataTables owns everything inside the mount element, Vue does not render there.
 */
export function useDataTable (context) {
  const { settings, slots, emit, onError, request, filters, selection, visibility, cells } = context
  const mount = shallowRef(null)
  const api = context.api
  const infoElement = shallowRef(null)
  const emptyElement = shallowRef(null)

  const pageInfo = shallowRef(null)
  const length = ref(settings.value.pageLength)
  const searchText = ref('')
  let searchTimer = null

  const hasAjax = () => Boolean(settings.value.ajax)
  const isServerSide = () => hasAjax() && settings.value.serverSide !== false

  // ---- configuration

  function checkbox (className, label) {
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.className = className
    input.setAttribute('aria-label', label)
    return input.outerHTML
  }

  function buildColumn (column, index) {
    const result = Object.assign({}, column)
    COLUMN_FIELDS.forEach(field => delete result[field])
    result.visible = visibility.isShown(column, index)

    if (column.checkbox) {
      const { text } = settings.value
      return Object.assign({
        data: null,
        title: checkbox(PAGE_CHECKBOX, text.selectAll),
        orderable: false,
        searchable: false,
        defaultContent: ''
      }, result, {
        className: ['v3dt-check-cell', column.className].filter(Boolean).join(' '),
        render: (value, type) => type === 'display' ? checkbox(ROW_CHECKBOX, text.selectRow) : ''
      })
    }

    const slotName = [column.name, column.data, columnKey(column, index)]
      .map(name => `cell-${name}`)
      .find(name => slots[name])
    if (slotName) {
      result.render = cells.renderer(slotName, column)
      // the column may have no value of its own, for example a column with buttons
      if (result.defaultContent === undefined) result.defaultContent = ''
    }
    return result
  }

  function buildConfig () {
    const { columns, options, info, data } = settings.value
    const labels = columns.map(columnLabel)
    const userCreatedRow = options.createdRow

    const config = Object.assign({
      // the browser sizes the columns. DataTables would render every row of the table to measure it.
      autoWidth: false,
      processing: hasAjax()
    }, options, {
      columns: columns.map(buildColumn),
      pageLength: length.value,
      layout: Object.assign({
        topStart: null,
        topEnd: null,
        bottomStart: info ? () => infoElement.value : null,
        bottomEnd: options.paging === false ? null : 'paging'
      }, options.layout),
      createdRow (row, rowData, index, rowCells) {
        Array.from(rowCells || row.cells).forEach((cell, column) => {
          if (labels[column]) cell.setAttribute('data-label', labels[column])
        })
        if (typeof userCreatedRow === 'function') userCreatedRow.call(this, row, rowData, index, rowCells)
      }
    })

    // DataTables sorts by the first column, which makes no sense for checkboxes
    if (!options.order && columns[0] && columns[0].checkbox) config.order = []
    if (searchText.value) config.search = Object.assign({}, options.search, { search: searchText.value })

    if (hasAjax()) {
      config.serverSide = isServerSide()
      config.ajax = (params, callback, tableSettings) => request.load(params, callback, tableSettings)
    } else if (data) {
      config.data = toRows(data, columns.length)
    }
    return config
  }

  // ---- life cycle

  function build () {
    const { tableId, tableClass } = settings.value
    const table = document.createElement('table')
    if (tableId) table.id = tableId
    table.className = ['v3dt-table', classNames(tableClass)].filter(Boolean).join(' ')
    mount.value.appendChild(table)

    const instance = markRaw(new DataTable(table, buildConfig()))
    api.value = instance

    const ifCurrent = callback => (...args) => { if (api.value === instance) callback(...args) }
    instance.on('draw', ifCurrent(afterDraw))
    instance.on('column-visibility', ifCurrent(visibility.onVisibilityChange))
    instance.on('dt-error', ifCurrent((event, tableSettings, code, message) => {
      onError(createError(message, 'table', { code }))
    }))

    if (!isServerSide()) {
      instance.search.fixed(FILTER_NAME, (text, row) => filters.matches(row))
    }
    visibility.apply()
    // a state restored by DataTables ("stateSave")
    length.value = instance.page.len()
    searchText.value = searchOf(instance)

    emit('ready', instance)
    if (api.value !== instance || request.loading.value) return
    // rows given as "data" are already drawn, before the listeners above were added
    if (isServerSide()) return
    instance.draw(false)
  }

  function destroy () {
    const instance = api.value
    if (!instance) return
    // first, because destroying shows all columns and that is not a choice of the user
    api.value = null
    clearTimeout(searchTimer)
    searchTimer = null
    request.cancel()
    cells.clear()
    instance.destroy(true)
    mount.value.replaceChildren()
  }

  function rebuild () {
    if (!mount.value) return
    destroy()
    build()
  }

  function afterDraw () {
    const instance = api.value
    const { recordsDisplay, recordsTotal, start, end } = instance.page.info()
    pageInfo.value = { start, end, recordsDisplay, recordsTotal }
    length.value = instance.page.len()
    // while the user types, the text in the box is newer than the text in the table
    if (!searchTimer) searchText.value = searchOf(instance)

    cells.sweep(instance)
    selection.sync()
    if (settings.value.normalizeRowActions) normalizeRowActions(instance.table().body(), settings.value.text)
    showEmpty(instance)
    emit('draw', instance)
  }

  function showEmpty (instance) {
    const cell = instance.table().body().querySelector('td.dt-empty')
    if (cell && slots.empty && !request.loading.value) cell.replaceChildren(emptyElement.value)
  }

  /** A failed first request must not leave "Loading..." in the table */
  function showLoadError () {
    if (!api.value || api.value.rows().count()) return
    const cell = api.value.table().body().querySelector('td.dt-empty')
    if (cell) cell.textContent = settings.value.text.loadError
  }

  // ---- actions

  function reload ({ resetPaging = false } = {}) {
    if (!api.value) return
    if (hasAjax()) api.value.ajax.reload(null, resetPaging)
    else api.value.draw(resetPaging)
  }

  /** Shows changes made inside rows which are not reactive */
  function refresh () {
    if (!api.value) return
    api.value.rows().invalidate('data')
    if (!isServerSide()) api.value.draw(false)
    else selection.sync()
  }

  function clearSelectionOn (reason) {
    if (settings.value.clearSelectionOn.includes(reason)) selection.clear()
  }

  function setLength (value) {
    length.value = value
    if (!api.value) return
    clearSelectionOn('length')
    api.value.page.len(value).draw()
  }

  function setSearch (value, isImmediate = false) {
    searchText.value = value
    clearTimeout(searchTimer)
    const run = () => {
      searchTimer = null
      if (!api.value || searchOf(api.value) === value) return
      clearSelectionOn('search')
      api.value.search(value).draw()
    }
    if (isImmediate) run()
    else searchTimer = setTimeout(run, settings.value.searchDelay)
  }

  // several props changed together make one request
  let isReloadPlanned = false
  function planReload () {
    if (isReloadPlanned) return
    isReloadPlanned = true
    nextTick(() => {
      isReloadPlanned = false
      reload({ resetPaging: true })
    })
  }

  // ---- props

  // These parts are fixed when DataTables starts, so a change creates the table again.
  // The comparison by value ignores new but equal objects from a template.
  watch(() => {
    const { columns, options, tableId, tableClass, info } = settings.value
    return [snapshot(columns), snapshot(options), tableId, classNames(tableClass), Boolean(info), hasAjax(), isServerSide()]
  }, (value, previous) => {
    if (!isSame(value, previous)) rebuild()
  }, { flush: 'post' })

  watch(() => settings.value.data && settings.value.data.slice(), rows => {
    const instance = api.value
    if (!instance || hasAjax()) return
    const page = instance.page()
    instance.clear()
    instance.rows.add(toRows(rows || [], settings.value.columns.length))
    instance.draw(false)
    // the page does not exist any more, DataTables goes to the first one then
    if (instance.page() < page) instance.page('last').draw('page')
  }, { flush: 'post' })

  watch(() => snapshot(settings.value.ajax), (value, previous) => {
    if (hasAjax() && previous && !isSame(value, previous)) planReload()
  })

  watch(() => {
    const { params } = settings.value
    return typeof params === 'function' ? '' : JSON.stringify(params)
  }, () => { if (hasAjax()) planReload() })

  watch(() => JSON.stringify([filters.values.value, filters.dateRange.value]), () => {
    clearSelectionOn('filter')
    if (isServerSide()) planReload()
    else if (api.value) api.value.draw()
  })

  watch(() => settings.value.pageLength, setLength)
  watch(visibility.hidden, visibility.apply)
  watch(selection.selected, selection.sync, { flush: 'post' })

  onMounted(() => {
    infoElement.value = document.createElement('div')
    infoElement.value.className = 'v3dt-info'
    emptyElement.value = document.createElement('div')
    emptyElement.value.className = 'v3dt-empty'
    visibility.load()
    build()
  })

  onBeforeUnmount(() => {
    visibility.dispose()
    destroy()
  })

  return {
    mount, infoElement, emptyElement, pageInfo, length, searchText,
    reload, refresh, setLength, setSearch, showLoadError, isServerSide
  }
}

/** The search can also be a function or a regular expression, which is not shown in the box */
function searchOf (api) {
  const value = api.search()
  return typeof value === 'string' ? value : ''
}

function classNames (value) {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map(classNames).filter(Boolean).join(' ')
  return Object.keys(value).filter(name => value[name]).join(' ')
}

