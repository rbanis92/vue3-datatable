/** Key of the plugin defaults in provide/inject */
export const DEFAULTS_KEY = Symbol('vue3-datatable')

export const DEFAULT_TEXT = {
  show: 'Show',
  entries: 'entries',
  all: 'All',
  search: 'Search...',
  searchLabel: 'Search records',
  columns: 'Columns',
  selected: '{count} selected',
  clearSelection: 'Clear selection',
  selectAll: 'Select all rows on this page',
  selectRow: 'Select row',
  dateFrom: 'From date',
  dateTo: 'To date',
  clearDates: 'Clear dates',
  moreActions: 'More actions',
  info: 'Showing {start} to {end} of {total} entries',
  infoFiltered: '(filtered from {max} total entries)',
  infoNoTotal: 'Showing {start} to {end} entries',
  infoEmpty: 'No entries',
  loadError: 'The data could not be loaded.'
}

/**
 * Values used when neither the component nor the plugin sets a prop.
 * The props themselves have no defaults, otherwise the plugin could not tell "not given" apart.
 */
export const DEFAULT_PROPS = {
  columns: [],
  dataSrc: undefined,
  tableClass: '',
  options: {},
  pageLength: 25,
  lengthMenu: [10, 25, 50, 100],
  mobileCards: true,
  search: true,
  searchDelay: 350,
  columnToggle: true,
  info: true,
  filters: [],
  dateFilter: false,
  bulkActions: [],
  clearSelectionOn: [],
  normalizeRowActions: false,
  text: DEFAULT_TEXT
}

/** Props whose objects are merged: built-in values, then plugin values, then component values */
export const MERGED_PROPS = ['text', 'options']

export const COLUMN_SAVE_DELAY = 400

/** Space between a menu and the edge of the window */
export const VIEWPORT_MARGIN = 8
