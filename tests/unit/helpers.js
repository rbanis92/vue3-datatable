import { flushPromises, mount } from '@vue/test-utils'
import { vi } from 'vitest'
import Vue3Datatable from '../../src'

export const wait = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms))

/** Waits for Vue, promises and the timers of DataTables */
export async function settle (ms = 5) {
  await flushPromises()
  await wait(ms)
  await flushPromises()
}

const mounted = []

export function mountTable (props = {}, options = {}) {
  const wrapper = mount(Vue3Datatable, { props, attachTo: document.body, ...options })
  mounted.push(wrapper)
  return wrapper
}

export function cleanup () {
  mounted.splice(0).forEach(wrapper => wrapper.unmount())
  document.body.innerHTML = ''
  window.localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
}

export const PEOPLE = [
  { id: 1, name: 'Ada', city: 'London', born: '1815-12-10' },
  { id: 2, name: 'Alan', city: 'London', born: '1912-06-23' },
  { id: 3, name: 'Grace', city: 'New York', born: '1906-12-09' },
  { id: 4, name: 'Linus', city: 'Helsinki', born: '1969-12-28' },
  { id: 5, name: 'Margaret', city: 'Paoli', born: '1936-08-17' }
]

export const COLUMNS = [
  { data: 'id', title: 'ID' },
  { data: 'name', title: 'Name' },
  { data: 'city', title: 'City' }
]

/** A server-side "ajax" function over PEOPLE which remembers the requests */
export function createServer (people = PEOPLE) {
  const requests = []
  const ajax = async params => {
    requests.push(params)
    return {
      draw: params.draw,
      recordsTotal: people.length,
      recordsFiltered: people.length,
      data: people.slice(params.start, params.start + params.length).map(row => ({ ...row }))
    }
  }
  return { ajax, requests, last: () => requests[requests.length - 1] }
}

/** Text of all cells, row by row */
export const cellTexts = wrapper => Array.from(wrapper.element.querySelectorAll('tbody tr'))
  .map(row => Array.from(row.cells).map(cell => cell.textContent.trim()))

export const columnTexts = (wrapper, index) => cellTexts(wrapper).map(row => row[index])
