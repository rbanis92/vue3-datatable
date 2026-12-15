import { describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { columnKey, columnLabel, format, getPath, htmlToText, isSame, toRows, toSearchParams } from '../../src/helpers'
import { normalizeResponse } from '../../src/composables/useRequest'

describe('helpers', () => {
  it('reads nested values', () => {
    expect(getPath({ a: { b: 2 } }, 'a.b')).toBe(2)
    expect(getPath({ a: null }, 'a.b')).toBeUndefined()
    expect(getPath(['x', 'y'], 1)).toBe('y')
  })

  it('formats texts and keeps unknown names', () => {
    expect(format('{start} of {total} {other}', { start: 1, total: 0 })).toBe('1 of 0 {other}')
  })

  it('takes the text of HTML without running it', () => {
    window.hacked = false
    expect(htmlToText('<b>Name</b> &amp; <img src="x" onerror="window.hacked = true">more')).toBe('Name & more')
    expect(window.hacked).toBe(false)
  })

  it('compares by value', () => {
    expect(isSame({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBe(true)
    expect(isSame({ a: 1 }, { a: 1, b: undefined })).toBe(false)
    expect(isSame({ run: () => 1 }, { run: () => 1 })).toBe(true)
    expect(isSame({ run: () => 1 }, { run: () => 2 })).toBe(false)
  })

  it('writes parameters like DataTables and jQuery', () => {
    const query = toSearchParams({
      draw: 1, columns: [{ data: 'id', search: { value: '', fixed: [] } }], ids: [4, 5], none: null, skip: undefined
    })
    expect(Array.from(query.entries())).toEqual([
      ['draw', '1'], ['columns[0][data]', 'id'], ['columns[0][search][value]', ''],
      ['ids[]', '4'], ['ids[]', '5'], ['none', '']
    ])
  })

  it('names columns by name, data and position', () => {
    expect(columnKey({ name: 'a', data: 'b' }, 3)).toBe('a')
    expect(columnKey({ data: 'b' }, 3)).toBe('b')
    expect(columnKey({ data: () => 1 }, 3)).toBe('3')
    expect(columnLabel({ title: '<i>City</i>' })).toBe('City')
    expect(columnLabel({ title: 'City', label: 'Town' })).toBe('Town')
  })

  it('removes proxies of rows and fills short array rows', () => {
    const raw = { id: 1 }
    expect(toRows(reactive([raw]), 1)[0]).toBe(raw)
    expect(toRows([['a']], 3)).toEqual([['a', '', '']])
    expect(toRows(null, 3)).toEqual([])
  })
})

describe('normalizeResponse', () => {
  const normalize = (answer, dataSrc) => normalizeResponse(answer, { draw: 7 }, dataSrc, 1)

  it('fills missing totals and keeps other keys', () => {
    expect(normalize({ data: [{}, {}], summary: 5 })).toMatchObject({
      draw: 7, recordsTotal: 2, recordsFiltered: 2, summary: 5
    })
    expect(normalize({ data: [], recordsTotal: '30', draw: '2' })).toMatchObject({
      draw: 2, recordsTotal: 30, recordsFiltered: 30
    })
  })

  it('finds the rows', () => {
    const rows = [{ id: 1 }]
    expect(normalize(rows).data).toEqual(rows)
    expect(normalize({ result: { items: rows } }, 'result.items').data).toEqual(rows)
    expect(normalize({ a: rows }, answer => answer.a).data).toEqual(rows)
    expect(normalize(null).data).toEqual([])
  })

  it('treats "error" in the answer as an error', () => {
    expect(() => normalize({ error: 'No access', data: [] })).toThrow('No access')
  })
})
