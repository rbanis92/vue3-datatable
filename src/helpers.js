import { toRaw } from 'vue'

export function isPlainObject (value) {
  if (value === null || typeof value !== 'object') return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

export function isEmpty (value) {
  return value === undefined || value === null || value === ''
}

/** Reads "customer.name" from an object */
export function getPath (source, path) {
  if (isEmpty(path)) return source
  return String(path).split('.').reduce(
    (value, key) => (value === undefined || value === null ? undefined : value[key]),
    source
  )
}

/** Replaces {name} in a text */
export function format (template, values) {
  return String(template).replace(/\{(\w+)\}/g, (match, key) => key in values ? values[key] : match)
}

/**
 * Text of an HTML fragment. The fragment is parsed in a separate document,
 * so images are not loaded and event attributes do not run.
 */
export function htmlToText (html) {
  if (isEmpty(html)) return ''
  const text = String(html)
  if (!/[<&]/.test(text)) return text.trim()
  return (new DOMParser().parseFromString(text, 'text/html').body.textContent || '').trim()
}

/**
 * Deep comparison of plain objects and arrays. Functions with the same source are equal: an object written
 * in a template gets new functions on every render of the parent, and that must not rebuild the table.
 */
export function isSame (first, second) {
  const a = toRaw(first)
  const b = toRaw(second)
  if (Object.is(a, b)) return true
  if (typeof a === 'function' && typeof b === 'function') return a.toString() === b.toString()
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((value, index) => isSame(value, b[index]))
  }
  if (!isPlainObject(a) || !isPlainObject(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length &&
    keys.every(key => Object.prototype.hasOwnProperty.call(b, key) && isSame(a[key], b[key]))
}

/** Copy of plain objects and arrays, used to notice changes made inside an object */
export function snapshot (value) {
  const raw = toRaw(value)
  if (Array.isArray(raw)) return value.map(snapshot)
  if (!isPlainObject(raw)) return raw
  return Object.keys(value).reduce((copy, key) => {
    copy[key] = snapshot(value[key])
    return copy
  }, {})
}

/**
 * Query string in the format of DataTables and jQuery: columns[0][data]=name&ids[]=1
 * @returns {URLSearchParams}
 */
export function toSearchParams (params) {
  const result = new URLSearchParams()

  const append = (name, value) => {
    if (typeof value === 'function' || value === undefined) return
    if (Array.isArray(value)) {
      value.forEach((item, index) => {
        const isNested = item !== null && typeof item === 'object'
        append(isNested ? `${name}[${index}]` : `${name}[]`, item)
      })
      return
    }
    if (value instanceof Date) {
      result.append(name, value.toISOString())
      return
    }
    if (value !== null && typeof value === 'object') {
      Object.keys(value).forEach(key => append(`${name}[${key}]`, value[key]))
      return
    }
    result.append(name, value === null ? '' : String(value))
  }

  Object.keys(params || {}).forEach(key => append(key, params[key]))
  return result
}

/** Error with the place it comes from: "request", "columns" or "table" */
export function createError (message, source, details = {}) {
  return Object.assign(new Error(message), { source }, details)
}

export function toError (error, source) {
  const result = error instanceof Error ? error : new Error(String(error))
  if (!result.source) {
    try {
      result.source = source
    } catch {
      // a frozen error is passed on as it is
    }
  }
  return result
}

/**
 * Name under which a column is remembered. A position would point to another column
 * after a new one is added, so it is the last choice.
 */
export function columnKey (column, index) {
  if (column && !isEmpty(column.name)) return String(column.name)
  if (column && (typeof column.data === 'string' || typeof column.data === 'number')) return String(column.data)
  return String(index)
}

export function columnLabel (column) {
  if (!column || column.checkbox) return ''
  return isEmpty(column.label) ? htmlToText(column.title) || String(column.name || '') : String(column.label)
}

/** Rows without Vue proxies. Array rows which are too short are filled, DataTables warns about them otherwise. */
export function toRows (rows, columnCount) {
  if (!Array.isArray(rows)) return []
  return toRaw(rows).map(item => {
    const row = toRaw(item)
    if (!Array.isArray(row) || row.length >= columnCount) return row
    return row.concat(new Array(columnCount - row.length).fill(''))
  })
}
