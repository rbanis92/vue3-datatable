import { computed, getCurrentInstance, inject, ref, watch } from 'vue'
import { DEFAULTS_KEY, DEFAULT_PROPS, MERGED_PROPS } from './constants'
import { isPlainObject, isSame } from './helpers'

// "default: undefined" keeps a missing boolean undefined instead of false,
// so the value of the plugin can be used
const prop = type => ({ type, default: undefined })

export const datatableProps = {
  // data
  columns: prop(Array),
  data: prop(Array),
  ajax: prop([String, Object, Function]),
  serverSide: prop(Boolean),
  params: prop([Object, Function]),
  dataSrc: prop([String, Function]),

  // table
  tableId: prop(String),
  tableClass: prop([String, Array, Object]),
  options: prop(Object),
  pageLength: prop(Number),
  lengthMenu: prop([Array, Boolean]),
  mobileCards: prop(Boolean),

  // toolbar
  search: prop(Boolean),
  searchPlaceholder: prop(String),
  searchDelay: prop(Number),
  columnToggle: prop(Boolean),
  info: prop([Boolean, String]),
  filters: prop(Array),
  filterValues: prop(Object),
  dateFilter: prop([Boolean, Object]),
  dateRange: prop(Object),

  // selection
  rowKey: prop([String, Function]),
  selected: prop(Array),
  bulkActions: prop(Array),
  clearSelectionOn: prop(Array),

  // columns
  hiddenColumns: prop(Array),
  columnStorage: prop([String, Object]),

  // other
  normalizeRowActions: prop(Boolean),
  text: prop(Object)
}

/** Component props with the plugin values and the built-in values behind them */
export function useSettings (props) {
  const defaults = inject(DEFAULTS_KEY, {})

  return computed(() => {
    const settings = {}
    Object.keys(datatableProps).forEach(name => {
      if (MERGED_PROPS.includes(name)) {
        settings[name] = Object.assign({}, DEFAULT_PROPS[name], defaults[name], props[name])
        return
      }
      settings[name] = [props[name], defaults[name], DEFAULT_PROPS[name]].find(value => value !== undefined)
    })

    // The plugin gives only details such as headers with a CSRF token. The table itself decides if it loads rows.
    settings.ajax = props.ajax
    if (isPlainObject(defaults.ajax) && props.ajax && typeof props.ajax !== 'function') {
      const own = typeof props.ajax === 'string' ? { url: props.ajax } : props.ajax
      settings.ajax = Object.assign({}, defaults.ajax, own, {
        headers: mergeHeaders(defaults.ajax.headers, own.headers)
      })
    }
    return settings
  })
}

function mergeHeaders (first, second) {
  if (!first || !second) return first || second
  return () => Object.assign({}, resolveHeaders(first), resolveHeaders(second))
}

export function resolveHeaders (headers) {
  return (typeof headers === 'function' ? headers() : headers) || {}
}

/**
 * State for v-model:<name> which also works without v-model.
 * Like useModel() of Vue 3.4, written here because Vue 3.3 is supported.
 */
export function useLocalModel (props, name, initial) {
  const instance = getCurrentInstance()
  const state = ref(props[name] === undefined ? initial() : props[name])

  watch(() => props[name], value => {
    if (value !== undefined && !isSame(value, state.value)) state.value = value
  }, { deep: true })

  const set = value => {
    state.value = value
    instance.emit(`update:${name}`, value)
  }

  return [state, set]
}
