const NAMES = ['Ada Lovelace', 'Alan Turing', 'Grace Hopper', 'Linus Torvalds', 'Margaret Hamilton', 'Dennis Ritchie', 'Barbara Liskov']
const CITIES = ['London', 'Dhaka', 'Oslo', 'Berlin', 'Toronto']
const STATUSES = ['active', 'inactive', 'pending']

export const rows = Array.from({ length: 137 }, (_, index) => ({
  id: index + 1,
  name: `${NAMES[index % NAMES.length]} ${index + 1}`,
  city: CITIES[index % CITIES.length],
  status: STATUSES[index % STATUSES.length],
  balance: ((index * 7919) % 100000) / 100,
  created_at: new Date(Date.UTC(2026, index % 12, 1 + (index % 28))).toISOString().slice(0, 10)
}))

export const columns = [
  { data: 'id', title: 'ID' },
  { data: 'name', title: 'Name', toggleable: false },
  { data: 'city', title: 'City' },
  { data: 'status', title: 'Status' },
  { data: 'balance', title: 'Balance', className: 'dt-right' },
  { data: 'created_at', title: 'Created' }
]

/** Answers like a server for DataTables */
export async function fakeServer (params, { signal } = {}) {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, 350)
    if (signal) {
      signal.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(new DOMException('Aborted', 'AbortError'))
      })
    }
  })
  if (params.fail) throw new Error('The fake server is down')

  const search = params.search.value.toLowerCase()
  const result = rows.filter(row =>
    (!search || `${row.name} ${row.city}`.toLowerCase().includes(search)) &&
    (!params.status || row.status === params.status) &&
    (!params.from_date || row.created_at >= params.from_date) &&
    (!params.to_date || row.created_at <= params.to_date))

  const [order] = params.order
  if (order) {
    const key = params.columns[order.column].data
    const direction = order.dir === 'desc' ? -1 : 1
    result.sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * direction)
  }
  return {
    draw: params.draw,
    recordsTotal: rows.length,
    recordsFiltered: result.length,
    data: result.slice(params.start, params.start + params.length)
  }
}
