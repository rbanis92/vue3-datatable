import { computed, ref } from 'vue'
import { COLUMN_SAVE_DELAY } from '../constants'
import { columnKey, columnLabel, toError } from '../helpers'
import { useLocalModel } from '../props'

/** Column menu and the remembered choice of the user */
export function useColumnVisibility (props, settings, getApi, onError) {
  // null: nothing is chosen yet, the columns are shown as the page defines them
  const [hidden, setHidden] = useLocalModel(props, 'hiddenColumns', () => null)
  const visible = ref([])
  let isApplying = false
  let saveTimer = null
  let isDisposed = false

  const isLocked = column => Boolean(column.checkbox || column.toggleable === false)

  /** Entries of the column menu */
  const items = computed(() => settings.value.columns
    .map((column, index) => ({
      index,
      label: columnLabel(column) || columnKey(column, index),
      isLocked: isLocked(column),
      isVisible: visible.value[index] !== false
    }))
    .filter(item => !item.isLocked))

  function isShown (column, index) {
    if (isLocked(column) || !hidden.value) return column.visible !== false
    return !hidden.value.includes(columnKey(column, index))
  }

  /** The stored choice. Reading from a server takes time, so it is applied when it arrives. */
  function load () {
    const { columnStorage } = settings.value
    if (!columnStorage || props.hiddenColumns !== undefined) return
    const use = keys => {
      if (!Array.isArray(keys) || isDisposed) return
      setHidden(keys.map(String))
      apply()
    }
    try {
      if (typeof columnStorage === 'string') {
        use(JSON.parse(window.localStorage.getItem(columnStorage)))
        return
      }
      const result = columnStorage.load && columnStorage.load()
      if (result && typeof result.then === 'function') {
        result.then(use).catch(error => onError(toError(error, 'columns')))
      } else {
        use(result)
      }
    } catch (error) {
      onError(toError(error, 'columns'))
    }
  }

  function save () {
    const { columnStorage } = settings.value
    if (!columnStorage) return
    clearTimeout(saveTimer)
    // several quick clicks are saved once
    saveTimer = setTimeout(flush, COLUMN_SAVE_DELAY)
  }

  async function flush () {
    clearTimeout(saveTimer)
    saveTimer = null
    const { columnStorage } = settings.value
    const keys = (hidden.value || []).slice()
    try {
      if (typeof columnStorage === 'string') window.localStorage.setItem(columnStorage, JSON.stringify(keys))
      else if (columnStorage.save) await columnStorage.save(keys)
    } catch (error) {
      onError(toError(error, 'columns'))
    }
  }

  /** Brings the table to the remembered choice, also over the state DataTables restored itself */
  function apply () {
    const api = getApi()
    if (!api) return
    if (hidden.value) {
      isApplying = true
      let isChanged = false
      settings.value.columns.forEach((column, index) => {
        const show = isShown(column, index)
        if (api.column(index).visible() === show) return
        api.column(index).visible(show, false)
        isChanged = true
      })
      isApplying = false
      if (isChanged) api.columns.adjust()
    }
    read()
  }

  function read () {
    visible.value = getApi().columns().visible().toArray()
  }

  function toggle (index, show) {
    const api = getApi()
    if (api) api.column(index).visible(show)
  }

  /** A column was shown or hidden: by the menu, by the API or by an extension such as Buttons */
  function onVisibilityChange () {
    if (isApplying) return
    read()
    setHidden(settings.value.columns
      .map((column, index) => ({ column, key: columnKey(column, index), isVisible: visible.value[index] }))
      .filter(({ column, isVisible }) => !isLocked(column) && !isVisible)
      .map(({ key }) => key))
    save()
  }

  function dispose () {
    isDisposed = true
    // a choice made just before leaving the page is not lost
    if (saveTimer) flush()
  }

  return { hidden, items, isShown, load, apply, toggle, onVisibilityChange, dispose }
}
