import { computed } from 'vue'
import { getPath, isEmpty, isPlainObject } from '../helpers'
import { useLocalModel } from '../props'

const EMPTY_RANGE = () => ({ from: '', to: '' })

/** Select filters and the date range */
export function useFilters (props, settings) {
  const filters = computed(() => settings.value.filters.map(normalizeFilter).filter(filter => filter.key))

  const [filterValues, setFilterValues] = useLocalModel(props, 'filterValues', () => ({}))
  const [dateRange, setDateRange] = useLocalModel(props, 'dateRange', EMPTY_RANGE)

  // values typed by the user win over the "value" of a filter, which is only the start value
  const values = computed(() => {
    const result = Object.assign({}, filterValues.value)
    filters.value.forEach(filter => {
      if (result[filter.key] === undefined) result[filter.key] = isEmpty(filter.value) ? '' : filter.value
    })
    return result
  })

  const dateNames = computed(() => {
    const { dateFilter } = settings.value
    const names = isPlainObject(dateFilter) ? dateFilter : {}
    return { from: names.from || 'from_date', to: names.to || 'to_date', column: names.column }
  })

  function setFilter (key, value) {
    setFilterValues(Object.assign({}, values.value, { [key]: value }))
  }

  /** Request parameters, sent with every request of a server-side table */
  function params () {
    const result = {}
    filters.value.forEach(filter => { result[filter.param] = values.value[filter.key] })
    if (settings.value.dateFilter) {
      const { from, to } = dateRange.value || {}
      if (from) result[dateNames.value.from] = from
      if (to) result[dateNames.value.to] = to
    }
    return result
  }

  /** The same filters for a table which has all rows in the browser */
  function matches (row) {
    const isMatch = filters.value.every(filter => {
      const value = values.value[filter.key]
      if (isEmpty(value)) return true
      if (typeof filter.match === 'function') return Boolean(filter.match(row, value))
      return String(getPath(row, filter.param)) === String(value)
    })
    if (!isMatch) return false

    const { column } = dateNames.value
    const { from, to } = dateRange.value || {}
    if (!settings.value.dateFilter || isEmpty(column) || (!from && !to)) return true
    const day = toDay(getPath(row, column))
    if (!day) return false
    return (!from || day >= from) && (!to || day <= to)
  }

  const hasDateRange = computed(() => Boolean(dateRange.value && (dateRange.value.from || dateRange.value.to)))

  return {
    filters,
    values,
    setFilter,
    dateRange,
    setDateRange,
    hasDateRange,
    emptyRange: EMPTY_RANGE,
    params,
    matches
  }
}

function normalizeFilter (filter) {
  const key = filter.key || filter.param
  const options = (filter.options || []).map(option => isPlainObject(option) ? option : { value: option, label: String(option) })
  // without an empty option a chosen filter could not be removed
  if (!options.some(option => isEmpty(option.value))) options.unshift({ value: '', label: filter.label || 'All' })
  return Object.assign({}, filter, { key, param: filter.param || key, options })
}

/** YYYY-MM-DD of a value, which compares correctly as a string */
function toDay (value) {
  if (isEmpty(value)) return ''
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10)
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = number => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
