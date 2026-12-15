# vue3-datatable

Vue 3 data table built on [DataTables.net](https://datatables.net) v3. It adds what a list page needs around the
table: a toolbar with search, filters and a date range, bulk selection, a column menu which remembers the choice,
Vue slots in cells, safe loading of server-side data, and cards on phones.

No jQuery, no CSS framework and no icon font.

## Features

- server-side and client-side rows, with `fetch` built in or your own HTTP client (axios etc.)
- outdated requests are aborted, late answers are ignored, errors are reported and never shown as an empty list
- search with a delay, select filters and a date range, all with `v-model`
- row selection which is kept on other pages, with bulk actions
- column menu, the choice is stored in `localStorage` or on your server
- Vue slots for cells: reactive, with access to `provide()` and global components
- every option, API method and extension of DataTables can still be used
- one small stylesheet with CSS variables and a dark mode
- TypeScript declarations

## Installation

```bash
npm install vue3-datatable3 datatables.net
```

Requires Vue 3.3+ and DataTables.net 3.

## Usage

```vue
<script setup>
import { ref } from 'vue'
import { Vue3Datatable } from 'vue3-datatable3'
import 'vue3-datatable3/style.css'

const selected = ref([])

const columns = [
  { checkbox: true },
  { data: 'name', title: 'Name' },
  { data: 'status', title: 'Status' },
  { data: 'created_at', title: 'Created' },
  { name: 'actions', title: 'Actions', orderable: false, searchable: false }
]
const filters = [
  { key: 'status', label: 'All statuses', options: ['active', 'inactive'] }
]
const actions = [
  { key: 'delete', label: 'Delete', class: 'v3dt-button v3dt-button-danger', handler: ids => console.log(ids) }
]
</script>

<template>
  <Vue3Datatable
    v-model:selected="selected"
    table-id="customers"
    row-key="id"
    ajax="/api/customers"
    :columns="columns"
    :filters="filters"
    :bulk-actions="actions"
    column-storage="customers-columns"
    date-filter
    @error="error => console.error(error)"
  >
    <template #cell-status="{ value }">
      <strong>{{ value }}</strong>
    </template>
    <template #cell-actions="{ row }">
      <a :href="`/customers/${row.id}`">Open</a>
    </template>
  </Vue3Datatable>
</template>
```

Or register it for the whole app. The plugin can also set values for all tables:

```js
import { createApp } from 'vue'
import { DatatablePlugin } from 'vue3-datatable3'
import 'vue3-datatable3/style.css'

createApp(App)
  .use(DatatablePlugin, {
    defaults: {
      pageLength: 50,
      ajax: {
        method: 'POST',
        // a function is called before every request
        headers: () => ({ 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content })
      },
      text: { search: 'Search records' }
    }
  })
  .mount('#app')
```

### Browser (CDN)

```html
<link rel="stylesheet" href="https://unpkg.com/vue3-datatable3/dist/vue3-datatable.css">
<script src="https://unpkg.com/vue@3"></script>
<script src="https://unpkg.com/datatables.net@3"></script>
<script src="https://unpkg.com/vue3-datatable3"></script>
<script>
  Vue.createApp({ /* ... */ }).use(Vue3Datatable.DatatablePlugin).mount('#app')
</script>
```

In a template inside an HTML page write `<vue3-datatable></vue3-datatable>` with a closing tag.

## Loading rows

### From a server

`ajax` is a URL, an object or a function.

```js
// GET /api/customers?draw=1&start=0&length=25&search[value]=...
const ajax = '/api/customers'

const ajax = {
  url: '/api/customers',
  method: 'POST',
  submitAs: 'json', // or 'form', the default
  headers: { Authorization: 'Bearer ...' }
}

// your own client, returns the body of the answer
const ajax = (params, { signal }) =>
  axios.post('/api/customers', params, { signal }).then(response => response.data)
```

The server gets the [parameters of DataTables](https://datatables.net/manual/server-side) together with `params`,
the filters and the date range. It answers with:

```json
{ "draw": 1, "recordsTotal": 137, "recordsFiltered": 12, "data": [{ "id": 1, "name": "Ada" }] }
```

`draw` and the totals may be missing. If the rows are not in `data`, set `data-src="result.items"` or a function.
Other keys of the answer are kept in `api.ajax.json()`. An `error` key is reported with the `error` event.

Requests with many columns have long URLs. Use `POST` when your server limits the length.

With `:server-side="false"` all rows are loaded once, then the browser sorts, searches and filters.

`params` adds parameters. The table loads again when the object changes:

```vue
<Vue3Datatable :params="{ team_id: teamId }" ... />
```

It can also be a function, called before every request: `params => { params.team_id = 4 }`.

### From an array

```vue
<Vue3Datatable :columns="columns" :data="rows" />
```

Adding, removing and replacing rows updates the table. Cell slots also follow changes inside reactive rows. Plain
cells are drawn by DataTables: call `refresh()` on the component after changing a value inside a row.

## Columns

A column takes all [column options of DataTables](https://datatables.net/reference/option/columns) and:

| Field | Description |
| --- | --- |
| `checkbox` | `true` for the column with checkboxes, needs `row-key` |
| `label` | plain text for the column menu and phone cards, default: the text of `title` |
| `toggleable` | `false` keeps the column out of the column menu |

If rows are arrays, the checkbox column counts as a column too. Set `data: 0`, `data: 1` etc. when the rows have no
value for it.

### Security

DataTables shows values as **HTML**. Use a cell slot for text written by users, because Vue escapes it, or
`render: DataTable.render.text()`.

## Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `columns` | Array | `[]` | see above |
| `data` | Array | | rows in the browser |
| `ajax` | String, Object, Function | | source of the rows |
| `server-side` | Boolean | `true` with `ajax` | the server sorts, searches and pages |
| `params` | Object, Function | | more request parameters |
| `data-src` | String, Function | `data` | where the rows are in the answer |
| `table-id` | String | | `id` of the table, set it when you use `stateSave` |
| `table-class` | String, Array, Object | | CSS classes of the table, for example `nowrap` |
| `options` | Object | `{}` | any [option of DataTables](https://datatables.net/reference/option/) |
| `page-length` | Number | `25` | rows per page |
| `length-menu` | Array, Boolean | `[10, 25, 50, 100]` | `-1` is "All", `false` hides the box |
| `mobile-cards` | Boolean | `true` | rows are cards below 768px |
| `search` | Boolean | `true` | search box |
| `search-placeholder` | String | | |
| `search-delay` | Number | `350` | milliseconds, Enter searches at once |
| `column-toggle` | Boolean | `true` | column menu |
| `info` | Boolean, `'no-total'` | `true` | `'no-total'` for servers which do not count the rows |
| `filters` | Array | `[]` | see below |
| `date-filter` | Boolean, Object | `false` | see below |
| `row-key` | String, Function | | unique value of a row, needed for the selection |
| `bulk-actions` | Array | `[]` | `{ key, label, title, class, icon, visible, handler }` |
| `clear-selection-on` | Array | `[]` | any of `'search'`, `'length'`, `'filter'` |
| `column-storage` | String, Object | | key in `localStorage`, or `{ load, save }` |
| `normalize-row-actions` | Boolean | `false` | see below |
| `text` | Object | | texts of the component, see `DatatableTexts` in the types |

`v-model`: `selected` (keys of rows), `filter-values` (object), `date-range` (`{ from, to }`), `hidden-columns`
(names of columns). All of them are optional.

New `columns`, `options`, `table-id` or `table-class` create the table again. They are compared by value, so objects
written in the template are fine. Functions count as equal when their source is equal.

### Filters

```js
const filters = [{
  key: 'status',        // name in v-model:filter-values
  param: 'status_id',   // request parameter, default: key
  label: 'All statuses',
  value: 1,             // start value
  options: [{ value: 1, label: 'Active' }, { value: 0, label: 'Inactive' }]
}]
```

For rows in the browser, `param` is the path of the value in the row. `match: (row, value) => Boolean` is your own
comparison. Put other controls in the `filters` slot and send their values with `params`.

`date-filter` sends `from_date` and `to_date` as `YYYY-MM-DD`. Other names: `{ from: 'start', to: 'end' }`. For rows in
the browser give the path of the date: `{ column: 'created_at' }`.

### Remembering columns

```js
const columnStorage = {
  load: () => axios.get('/preferences/customers').then(response => response.data), // ['name', 'city']
  save: hidden => axios.post('/preferences/customers', { hidden })
}
```

Columns are stored by `name`, then `data`, so a new column does not change the choice.

### Row actions

`normalize-row-actions` is for servers which send action buttons as HTML in the last column. Two or three buttons are
grouped. Of four or more, one stays visible and the others move to a menu. The visible one is the button with
`data-primary`, else the one named "View", else the first.

## Events

| Event | Value |
| --- | --- |
| `ready` | API of DataTables |
| `draw` | API of DataTables, after every draw |
| `error` | `Error` with `source` (`'request'`, `'columns'`, `'table'`) and for requests `status`, `response`, `data` |
| `action` | `{ key, ids, api }` |
| `filter-change` | `{ key, value, values }` |

Errors go to the console when there is no listener.

## Slots

| Slot | Values |
| --- | --- |
| `cell-<name>` | `row`, `value`, `rowIndex`, `columnIndex`. The name is `name` or `data` of the column. |
| `filters`, `toolbar-start`, `toolbar-end`, `bulk-actions` | `api`, `selected`, `reload`, `clearSelection` |
| `date-filter` | `range`, `setRange({ from, to })`, `clear()`. Needs the `date-filter` prop. |
| `info` | `start`, `end`, `recordsDisplay`, `recordsTotal`, `text` |
| `empty` | `search`, `isFiltered` |

## Methods

```vue
<Vue3Datatable ref="table" ... />
```

- `table.value.reload({ resetPaging: false })` loads the rows again
- `table.value.refresh()` shows values changed inside plain rows
- `table.value.clearSelection()`
- `table.value.api` is the [API of DataTables](https://datatables.net/reference/api/)

## Extensions

Import an extension and use it in `options`:

```js
import 'datatables.net-buttons'
import 'datatables.net-buttons/js/buttons.html5.mjs'

const options = { layout: { topStart: { buttons: ['copy', 'csv'] } } }
```

Extensions have their own stylesheets.

## Styles

```css
.v3dt {
  --v3dt-primary: #7c3aed;
  --v3dt-primary-soft: #f3e8ff;
  --v3dt-radius: 4px;
}
```

All variables are at the top of
[vue3-datatable.css](https://github.com/rbanis92/vue3-datatable/blob/main/src/styles/vue3-datatable.css). Dark mode is
on inside an element with `class="dark"`, `data-theme="dark"` or `data-bs-theme="dark"`.

## Development

```bash
npm run dev         # playground with examples and a page of all states
npm test
npm run test:types
npm run build
```

## License

MIT
