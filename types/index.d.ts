import type { Api, ColumnOptions, Options } from 'datatables.net'
import type { Component, ComponentPublicInstance, Plugin, PublicProps, VNode } from 'vue'

export type DatatableApi = Api<any>
/** Key of a row, see the "rowKey" prop */
export type DatatableKey = string | number

export interface DatatableColumn extends Partial<Omit<ColumnOptions, 'data'>> {
  /** path of the value in a row, "customer.name" reads nested objects */
  data?: any
  /** plain text for the column menu and the cards on phones, default: the text of "title" */
  label?: string
  /** false: the column is not in the column menu */
  toggleable?: boolean
  /** column with checkboxes to select rows, needs the "rowKey" prop */
  checkbox?: boolean
}

export type DatatableHeaders = Record<string, string>

export interface DatatableAjaxOptions {
  url: string
  /** default: GET */
  method?: string
  /** a function is called before every request */
  headers?: DatatableHeaders | (() => DatatableHeaders)
  /** body of requests which are not GET, default: "form" */
  submitAs?: 'form' | 'json'
  /** default: "same-origin" */
  credentials?: RequestCredentials
}

/** Loads the rows with your own HTTP client. Returns the body of the answer. */
export type DatatableAjaxFunction = (
  params: Record<string, any>,
  context: { signal: AbortSignal }
) => Promise<any> | any

export interface DatatableFilterOption {
  value: any
  label: string
}

export interface DatatableFilter {
  /** name of the filter in "filterValues", default: "param" */
  key?: string
  /** name of the request parameter, or the path in a row for rows in the browser. Default: "key" */
  param?: string
  /** name of the filter, also the text of the empty option */
  label?: string
  options: Array<DatatableFilterOption | string | number>
  /** start value */
  value?: any
  /** own comparison, only for rows in the browser */
  match?: (row: any, value: any) => boolean
}

export interface DatatableDateRange {
  /** YYYY-MM-DD, empty without a limit */
  from: string
  to: string
}

export interface DatatableDateFilter {
  /** name of the request parameter, default: "from_date" */
  from?: string
  /** name of the request parameter, default: "to_date" */
  to?: string
  /** path of the date in a row, only for rows in the browser */
  column?: string
}

export interface DatatableBulkAction {
  key: string
  label: string
  title?: string
  /** CSS classes of the button, default: "v3dt-button" */
  class?: string
  /** CSS classes of an icon font, or a component */
  icon?: string | Component
  visible?: boolean | ((ids: any[]) => boolean)
  handler?: (ids: any[], api: DatatableApi) => void
}

export interface DatatableColumnStorage {
  /** names of the hidden columns, null when nothing is stored */
  load?: () => string[] | null | undefined | Promise<string[] | null | undefined>
  save?: (hidden: string[]) => void | Promise<any>
}

export interface DatatableTexts {
  show?: string
  entries?: string
  all?: string
  search?: string
  searchLabel?: string
  columns?: string
  /** {count} */
  selected?: string
  clearSelection?: string
  selectAll?: string
  selectRow?: string
  dateFrom?: string
  dateTo?: string
  clearDates?: string
  moreActions?: string
  /** {start} {end} {total} */
  info?: string
  /** {max} */
  infoFiltered?: string
  /** {start} {end} */
  infoNoTotal?: string
  infoEmpty?: string
  loadError?: string
}

export type DatatableError = Error & {
  /** "request": loading rows, "columns": loading or saving the column choice, "table": DataTables itself */
  source?: 'request' | 'columns' | 'table'
  status?: number
  response?: Response
  data?: any
  code?: number
}

export interface DatatableProps {
  columns?: DatatableColumn[]
  /** rows in the browser */
  data?: any[]
  /** URL, options or your own function which loads the rows */
  ajax?: string | DatatableAjaxOptions | DatatableAjaxFunction
  /** default: true with "ajax". False: all rows are loaded once. */
  serverSide?: boolean
  /** more request parameters. A function may change the object or return a new one. */
  params?: Record<string, any> | ((params: Record<string, any>) => Record<string, any> | void)
  /** path of the rows in the answer, default: "data" */
  dataSrc?: string | ((answer: any) => any[])

  tableId?: string
  tableClass?: string | any[] | Record<string, boolean>
  /** any option of DataTables */
  options?: Partial<Options>
  /** default: 25 */
  pageLength?: number
  /** default: [10, 25, 50, 100], -1 shows all rows, false hides the box */
  lengthMenu?: Array<number | { value: number, label: string }> | boolean
  /** show rows as cards on phones, default: true */
  mobileCards?: boolean

  search?: boolean
  searchPlaceholder?: string
  /** milliseconds, default: 350 */
  searchDelay?: number
  columnToggle?: boolean
  /** "no-total": for servers which do not count all rows */
  info?: boolean | 'no-total'
  filters?: DatatableFilter[]
  filterValues?: Record<string, any>
  dateFilter?: boolean | DatatableDateFilter
  dateRange?: DatatableDateRange

  /** path of a unique value in a row, or a function */
  rowKey?: string | ((row: any) => any)
  selected?: any[]
  bulkActions?: DatatableBulkAction[]
  /** what removes the selection, default: nothing */
  clearSelectionOn?: Array<'search' | 'length' | 'filter'>

  /** names of the hidden columns */
  hiddenColumns?: string[]
  /** where the column choice is remembered: a key of localStorage, or your own functions */
  columnStorage?: string | DatatableColumnStorage

  /** group action buttons which the server sends as HTML in the last column */
  normalizeRowActions?: boolean
  text?: DatatableTexts
}

export interface DatatableEmits {
  ready: (api: DatatableApi) => void
  draw: (api: DatatableApi) => void
  error: (error: DatatableError) => void
  action: (event: { key: string, ids: any[], api: DatatableApi }) => void
  'filter-change': (event: { key: string, value: any, values: Record<string, any> }) => void
  'update:selected': (selected: any[]) => void
  'update:filterValues': (values: Record<string, any>) => void
  'update:dateRange': (range: DatatableDateRange) => void
  'update:hiddenColumns': (hidden: string[]) => void
}

export interface DatatableExposed {
  /** DataTables API, null before the component is mounted */
  readonly api: DatatableApi | null
  /** loads the rows again */
  reload: (options?: { resetPaging?: boolean }) => void
  /** shows changes made inside rows which are not reactive */
  refresh: () => void
  clearSelection: () => void
}

export interface DatatableCellSlotProps {
  row: any
  value: any
  rowIndex: number
  columnIndex: number
}

export interface DatatableToolbarSlotProps {
  api: DatatableApi | null
  selected: any[]
  reload: DatatableExposed['reload']
  clearSelection: () => void
}

export interface DatatableSlots {
  [cell: `cell-${string}`]: (props: DatatableCellSlotProps) => VNode[]
  'toolbar-start': (props: DatatableToolbarSlotProps) => VNode[]
  'toolbar-end': (props: DatatableToolbarSlotProps) => VNode[]
  'bulk-actions': (props: DatatableToolbarSlotProps) => VNode[]
  filters: (props: DatatableToolbarSlotProps) => VNode[]
  'date-filter': (props: {
    range: DatatableDateRange
    setRange: (range: Partial<DatatableDateRange>) => void
    clear: () => void
  }) => VNode[]
  info: (props: { start?: number, end?: number, recordsDisplay?: number, recordsTotal?: number, text: string }) => VNode[]
  empty: (props: { search: string, isFiltered: boolean }) => VNode[]
}

export interface DatatableListeners {
  onReady?: DatatableEmits['ready']
  onDraw?: DatatableEmits['draw']
  onError?: DatatableEmits['error']
  onAction?: DatatableEmits['action']
  onFilterChange?: DatatableEmits['filter-change']
  'onUpdate:selected'?: DatatableEmits['update:selected']
  'onUpdate:filterValues'?: DatatableEmits['update:filterValues']
  'onUpdate:dateRange'?: DatatableEmits['update:dateRange']
  'onUpdate:hiddenColumns'?: DatatableEmits['update:hiddenColumns']
}

export declare const Vue3Datatable: {
  new (): ComponentPublicInstance<DatatableProps> & DatatableExposed & {
    $props: PublicProps & DatatableProps & DatatableListeners
    $slots: Partial<DatatableSlots>
  }
}

export interface DatatablePluginOptions {
  /** values for props which a table does not set itself */
  defaults?: Omit<DatatableProps, 'ajax'> & { ajax?: Partial<DatatableAjaxOptions> }
}

export declare const DatatablePlugin: Plugin<[DatatablePluginOptions?]>

export default Vue3Datatable

declare module 'vue' {
  export interface GlobalComponents {
    Vue3Datatable: typeof Vue3Datatable
  }
}
