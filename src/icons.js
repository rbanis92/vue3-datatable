import { h } from 'vue'

const PATHS = {
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35',
  columns: 'M4 4h16v16H4zM9.33 4v16M14.67 4v16',
  close: 'M6 6l12 12M18 6L6 18',
  chevron: 'M6 9l6 6 6-6'
}

/** Small line icons, so no icon font is needed */
export const DatatableIcon = ({ name }) => h('svg', {
  class: 'v3dt-icon',
  viewBox: '0 0 24 24',
  width: 16,
  height: 16,
  fill: 'none',
  stroke: 'currentColor',
  'stroke-width': 2,
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
  'aria-hidden': 'true'
}, [h('path', { d: PATHS[name] })])

DatatableIcon.props = ['name']
