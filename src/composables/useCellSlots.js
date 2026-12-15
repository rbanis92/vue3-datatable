import { defineComponent, getCurrentInstance, h, reactive, render, shallowReactive } from 'vue'
import { getPath } from '../helpers'

/** Renders the slot as a component, so it is updated when data used in the slot changes */
const CellContent = defineComponent({
  name: 'Vue3DatatableCell',
  props: {
    cell: { type: Object, required: true },
    getSlot: { type: Function, required: true }
  },
  setup (props) {
    return () => {
      const slot = props.getSlot()
      if (!slot) return null
      const { row, value, path, rowIndex, columnIndex, revision } = props.cell
      return slot({
        row,
        // read from the row, so a change in reactive rows is shown
        value: path === null ? value : getPath(row, path),
        rowIndex,
        columnIndex,
        // read here to render again after refresh(), plain rows are not tracked by Vue
        revision
      })
    }
  }
})

/**
 * Vue slots in cells of DataTables. A cell gets a host element and the slot is rendered into it at once,
 * because DataTables needs the content when it draws the table.
 */
export function useCellSlots (slots, isRowReactive) {
  const instance = getCurrentInstance()
  const cells = new Map()
  let appContext = null

  // the parents' provide() values are available in the slot
  function context () {
    if (!appContext) appContext = Object.assign({}, instance.appContext, { provides: instance.provides })
    return appContext
  }

  function unmount (key) {
    render(null, cells.get(key).host)
    cells.delete(key)
  }

  /** "render" option of a column which shows the slot */
  function renderer (slotName, column) {
    const path = typeof column.data === 'string' || typeof column.data === 'number' ? column.data : null

    return (value, type, rawRow, meta) => {
      if (type !== 'display') {
        return typeof column.render === 'function' ? column.render(value, type, rawRow, meta) : value
      }

      const key = `${meta.row},${meta.col}`
      const row = isRowReactive() && rawRow !== null && typeof rawRow === 'object' ? reactive(rawRow) : rawRow
      const known = cells.get(key)
      if (known && known.rawRow === rawRow) {
        Object.assign(known.cell, { value, revision: known.cell.revision + 1 })
        return known.host
      }
      if (known) unmount(key)

      const host = document.createElement('div')
      host.className = 'v3dt-cell'
      const cell = shallowReactive({ row, value, path, rowIndex: meta.row, columnIndex: meta.col, revision: 0 })
      const vnode = h(CellContent, { cell, getSlot: () => slots[slotName] })
      vnode.appContext = context()
      render(vnode, host)
      cells.set(key, { host, cell, rawRow, rowIndex: meta.row })
      return host
    }
  }

  /** Removes slots of rows which are not in the table any more */
  function sweep (api) {
    if (!cells.size) return
    const rows = api.settings()[0].data
    Array.from(cells.keys()).forEach(key => {
      const { rowIndex, rawRow } = cells.get(key)
      if (!rows[rowIndex] || rows[rowIndex].data !== rawRow) unmount(key)
    })
  }

  function clear () {
    Array.from(cells.keys()).forEach(unmount)
  }

  return { renderer, sweep, clear }
}
