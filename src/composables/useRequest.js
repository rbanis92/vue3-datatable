import { ref } from 'vue'
import { createError, getPath, isPlainObject, toError, toRows, toSearchParams } from '../helpers'
import { resolveHeaders } from '../props'

/**
 * Loads rows for DataTables. Only the newest request may answer: an older one is aborted,
 * and if its answer still arrives, it is ignored.
 */
export function useRequest ({ settings, extraParams, columnCount, onError }) {
  const loading = ref(false)
  let controller = null
  let sequence = 0

  function cancel () {
    sequence++
    if (controller) controller.abort()
    controller = null
    loading.value = false
  }

  /** The "ajax" function given to DataTables */
  function load (tableParams, callback, context) {
    cancel()
    const current = sequence
    const abort = new AbortController()
    controller = abort
    loading.value = true

    const isCurrent = () => current === sequence

    const fail = error => {
      if (!isCurrent()) return
      loading.value = false
      stopProcessing(context)
      onError(toError(error, 'request'))
    }

    // in a promise, so an error thrown by the user's "params" or "ajax" function is handled too
    Promise.resolve()
      .then(() => {
        if (!isCurrent()) return undefined
        return send(buildParams(tableParams), abort.signal)
      })
      .then(answer => {
        if (!isCurrent()) return
        const json = normalizeResponse(answer, tableParams, settings.value.dataSrc, columnCount())
        loading.value = false
        callback(json)
      })
      .catch(fail)
  }

  function buildParams (tableParams) {
    const { params } = settings.value
    let result = Object.assign({}, tableParams)
    if (typeof params === 'function') {
      // the function may change the object or return a new one
      const returned = params(result)
      if (returned !== undefined && returned !== null) result = returned
    } else if (params) {
      Object.assign(result, params)
    }
    return Object.assign({}, result, extraParams())
  }

  function send (params, signal) {
    const { ajax } = settings.value
    if (typeof ajax === 'function') return ajax(params, { signal })
    return sendRequest(typeof ajax === 'string' ? { url: ajax } : ajax, params, signal)
  }

  return { loading, load, cancel }
}

/** DataTables ignores "processing(false)" while it waits for an answer to draw */
function stopProcessing (context) {
  if (!context) return
  context.doingDraw = false
  if (context.api && typeof context.api.processing === 'function') context.api.processing(false)
}

async function sendRequest (ajax, params, signal) {
  const method = (ajax.method || 'GET').toUpperCase()
  const request = {
    method,
    signal,
    credentials: ajax.credentials || 'same-origin',
    headers: Object.assign({
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    }, resolveHeaders(ajax.headers))
  }
  let url = ajax.url

  if (method === 'GET' || method === 'HEAD') {
    const query = toSearchParams(params).toString()
    const [address, hash] = url.split('#')
    if (query) url = address + (address.includes('?') ? '&' : '?') + query + (hash ? `#${hash}` : '')
  } else if (ajax.submitAs === 'json') {
    request.headers['Content-Type'] = 'application/json'
    request.body = JSON.stringify(params)
  } else {
    request.body = toSearchParams(params)
  }

  const response = await fetch(url, request)
  const body = await response.text()
  let data = body
  let isJson = false
  try {
    data = body === '' ? {} : JSON.parse(body)
    isJson = true
  } catch {
    // handled below, an error page of the server is often HTML
  }

  const details = { status: response.status, response, data }
  if (!response.ok) {
    throw createError(`The server answered with status ${response.status}.`, 'request', details)
  }
  // An expired session often redirects to a login page with status 200. That is not an empty list.
  if (!isJson) throw createError('The server did not answer with JSON.', 'request', details)
  return data
}

/** Brings an answer to the form DataTables needs and keeps all other keys of it */
export function normalizeResponse (answer, tableParams, dataSrc, columnCount) {
  if (answer !== null && typeof answer === 'object' && answer.error) {
    throw createError(htmlMessage(answer.error), 'request', { data: answer })
  }

  let rows
  if (typeof dataSrc === 'function') rows = dataSrc(answer)
  else if (typeof dataSrc === 'string') rows = getPath(answer, dataSrc)
  else rows = Array.isArray(answer) ? answer : answer && answer.data

  const json = isPlainObject(answer) ? Object.assign({}, answer) : {}
  json.data = toRows(rows, columnCount)
  json.draw = toCount(json.draw, (tableParams && tableParams.draw) || 0)
  json.recordsTotal = toCount(json.recordsTotal, json.data.length)
  json.recordsFiltered = toCount(json.recordsFiltered, json.recordsTotal)
  return json
}

function htmlMessage (error) {
  if (typeof error === 'string') return error
  return (error && error.message) || 'The server answered with an error.'
}

function toCount (value, fallback) {
  const number = parseInt(value, 10)
  return Number.isFinite(number) ? number : fallback
}
