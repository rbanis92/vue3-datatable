import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { cellTexts, cleanup, COLUMNS, columnTexts, createServer, mountTable, PEOPLE, settle } from './helpers'

afterEach(cleanup)

const answer = (body, { status = 200 } = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => typeof body === 'string' ? body : JSON.stringify(body)
})
const stubFetch = reply => {
  const fetch = vi.fn(async (...args) => typeof reply === 'function' ? reply(...args) : answer(reply))
  vi.stubGlobal('fetch', fetch)
  return fetch
}
const page = { recordsTotal: 5, recordsFiltered: 5, data: PEOPLE }

describe('built-in requests', () => {
  it('sends a GET request with the parameters of DataTables', async () => {
    const fetch = stubFetch(page)
    const wrapper = mountTable({ columns: COLUMNS, ajax: '/people?type=1', params: { team: 4 } })
    await settle()

    const [url, request] = fetch.mock.calls[0]
    const query = new URL(url, 'http://localhost').searchParams
    expect(request.method).toBe('GET')
    expect(request.headers['X-Requested-With']).toBe('XMLHttpRequest')
    expect(query.get('type')).toBe('1')
    expect(query.get('team')).toBe('4')
    expect(query.get('start')).toBe('0')
    expect(query.get('length')).toBe('25')
    expect(query.get('columns[1][data]')).toBe('name')
    expect(query.get('order[0][dir]')).toBe('asc')
    expect(columnTexts(wrapper, 1)).toEqual(PEOPLE.map(row => row.name))
    expect(wrapper.text()).toContain('Showing 1 to 5 of 5 entries')
  })

  it('sends POST as a form or JSON with fresh headers', async () => {
    const fetch = stubFetch(page)
    let token = 'a'
    const ajax = { url: '/people', method: 'post', headers: () => ({ 'X-Token': token }) }
    const wrapper = mountTable({ columns: COLUMNS, ajax })
    await settle()
    expect(fetch.mock.calls[0][1].body).toBeInstanceOf(URLSearchParams)
    expect(fetch.mock.calls[0][1].headers['X-Token']).toBe('a')

    token = 'b'
    await wrapper.setProps({ ajax: { ...ajax, submitAs: 'json' } })
    await settle()
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(JSON.parse(fetch.mock.calls[1][1].body).length).toBe(25)
    expect(fetch.mock.calls[1][1].headers['X-Token']).toBe('b')
  })

  it.each([
    ['an HTTP error', () => answer({ message: 'Expired' }, { status: 419 }), { status: 419, data: { message: 'Expired' } }],
    ['a login page', () => answer('<html>Login</html>'), { status: 200, data: '<html>Login</html>' }],
    ['a network error', () => { throw new TypeError('Failed to fetch') }, { message: 'Failed to fetch' }],
    ['an error in the JSON', () => answer({ error: 'Broken query' }), { message: 'Broken query' }]
  ])('reports %s and does not show an empty list', async (name, reply, expected) => {
    stubFetch(reply)
    const onError = vi.fn()
    const alert = vi.fn()
    vi.stubGlobal('alert', alert)
    const wrapper = mountTable({ columns: COLUMNS, ajax: '/people', onError })
    await settle()

    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError.mock.calls[0][0]).toMatchObject({ source: 'request', ...expected })
    expect(alert).not.toHaveBeenCalled()
    expect(wrapper.attributes('aria-busy')).toBe('false')
    expect(wrapper.find('.dt-processing').element.style.display).toBe('none')
    expect(wrapper.find('td.dt-empty').text()).toBe('The data could not be loaded.')
  })

  it('keeps the rows when a later request fails, and can load again', async () => {
    let isDown = false
    stubFetch(() => isDown ? answer('', { status: 500 }) : answer(page))
    const wrapper = mountTable({ columns: COLUMNS, ajax: '/people', onError: () => {} })
    await settle()
    isDown = true
    wrapper.vm.reload()
    await settle()
    expect(cellTexts(wrapper)).toHaveLength(5)
    isDown = false
    wrapper.vm.reload()
    await settle()
    expect(cellTexts(wrapper)).toHaveLength(5)
    expect(wrapper.emitted('draw')).toHaveLength(2)
  })

  it('writes an error to the console when nobody listens', async () => {
    stubFetch(() => answer('', { status: 500 }))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    mountTable({ columns: COLUMNS, ajax: '/people' })
    await settle()
    expect(log).toHaveBeenCalledTimes(1)
  })
})

describe('own "ajax" function', () => {
  it('aborts the older request and ignores its late answer', async () => {
    const calls = []
    const ajax = (params, { signal }) => new Promise(resolve => calls.push({ params, signal, resolve }))
    const onError = vi.fn()
    const wrapper = mountTable({ columns: COLUMNS, ajax, onError })
    await settle()
    wrapper.vm.reload()
    await settle()

    expect(calls).toHaveLength(2)
    expect(calls[0].signal.aborted).toBe(true)
    calls[1].resolve({ data: [PEOPLE[1]] })
    await settle()
    calls[0].resolve({ data: [PEOPLE[0]] })
    await settle()
    expect(columnTexts(wrapper, 1)).toEqual(['Alan'])
    expect(onError).not.toHaveBeenCalled()
  })

  it('aborts the request when the component is removed', async () => {
    let signal
    const wrapper = mountTable({ columns: COLUMNS, ajax: (params, context) => new Promise(() => { signal = context.signal }) })
    await settle()
    wrapper.unmount()
    expect(signal.aborted).toBe(true)
  })

  it('accepts a "params" function which changes or replaces the parameters', async () => {
    const server = createServer()
    const wrapper = mountTable({ columns: COLUMNS, ajax: server.ajax, params: params => { params.extra = 1 } })
    await settle()
    expect(server.last()).toMatchObject({ extra: 1, start: 0 })

    await wrapper.setProps({ params: ({ start, length, draw }) => ({ start, length, draw }) })
    wrapper.vm.reload()
    await settle()
    expect(Object.keys(server.last()).sort()).toEqual(['draw', 'length', 'start'])
  })

  it('loads again from the first page when the "params" object changes', async () => {
    const server = createServer()
    const wrapper = mountTable({ columns: COLUMNS, ajax: server.ajax, params: { team: 1 }, pageLength: 2 })
    await settle()
    wrapper.vm.api.page(1).draw('page')
    await settle()
    expect(server.last().start).toBe(2)

    await wrapper.setProps({ params: { team: 1 } })
    await settle()
    expect(server.requests).toHaveLength(2)

    await wrapper.setProps({ params: { team: 2 } })
    await settle()
    expect(server.requests).toHaveLength(3)
    expect(server.last()).toMatchObject({ team: 2, start: 0 })
  })

  it('loads all rows once with server-side="false"', async () => {
    const ajax = vi.fn(async () => ({ data: PEOPLE }))
    const wrapper = mountTable({ columns: COLUMNS, ajax, serverSide: false, pageLength: 2 })
    await settle()
    expect(columnTexts(wrapper, 1)).toEqual(['Ada', 'Alan'])
    wrapper.vm.api.page(1).draw('page')
    await nextTick()
    expect(columnTexts(wrapper, 1)).toEqual(['Grace', 'Linus'])
    expect(ajax).toHaveBeenCalledTimes(1)
  })
})
