import { computed } from 'vue'
import { getPath, isEmpty } from '../helpers'
import { useLocalModel } from '../props'

export const ROW_CHECKBOX = 'v3dt-check'
export const PAGE_CHECKBOX = 'v3dt-check-all'

/** Rows selected with the checkbox column. The keys are kept while the user changes pages. */
export function useSelection (props, settings, getApi) {
  const [selected, setSelected] = useLocalModel(props, 'selected', () => [])

  const hasSelection = computed(() => selected.value.length > 0)

  function keyOf (row) {
    const { rowKey } = settings.value
    if (!rowKey || !row) return undefined
    return typeof rowKey === 'function' ? rowKey(row) : getPath(row, rowKey)
  }

  function select (keys) {
    setSelected(Array.from(new Set(keys.filter(key => !isEmpty(key)))))
    sync()
  }

  function clear () {
    if (hasSelection.value) select([])
  }

  /** Rows on the current page with their keys and checkboxes */
  function pageRows () {
    const api = getApi()
    if (!api) return []
    const result = []
    api.rows({ page: 'current' }).every(function () {
      const node = this.node()
      const checkbox = node && node.querySelector(`.${ROW_CHECKBOX}`)
      if (checkbox) result.push({ node, checkbox, key: keyOf(this.data()) })
    })
    return result
  }

  /** Shows the selected keys in the checkboxes, needed after every draw because DataTables creates new rows */
  function sync () {
    const api = getApi()
    if (!api || !settings.value.columns.some(column => column.checkbox)) return
    const keys = new Set(selected.value)
    let total = 0
    let checked = 0
    pageRows().forEach(({ node, checkbox, key }) => {
      const isUsable = !isEmpty(key)
      checkbox.disabled = !isUsable
      checkbox.checked = isUsable && keys.has(key)
      node.classList.toggle('v3dt-selected', checkbox.checked)
      if (isUsable) total++
      if (checkbox.checked) checked++
    })
    api.table().container().querySelectorAll(`.${PAGE_CHECKBOX}`).forEach(checkbox => {
      checkbox.disabled = total === 0
      checkbox.checked = total > 0 && checked === total
      checkbox.indeterminate = checked > 0 && checked < total
    })
  }

  /** One listener on the root element works for all rows, also for those created later */
  function onChange (event) {
    const target = event.target
    if (!target || !target.classList) return
    if (target.classList.contains(PAGE_CHECKBOX)) {
      const keys = new Set(selected.value)
      pageRows().forEach(({ key }) => {
        if (isEmpty(key)) return
        if (target.checked) keys.add(key)
        else keys.delete(key)
      })
      select(Array.from(keys))
      return
    }
    if (!target.classList.contains(ROW_CHECKBOX)) return
    const current = pageRows().find(({ checkbox }) => checkbox === target)
    if (!current || isEmpty(current.key)) return
    const others = selected.value.filter(key => key !== current.key)
    select(target.checked ? others.concat([current.key]) : others)
  }

  return { selected, hasSelection, select, clear, sync, onChange }
}
