<script setup>
import { computed, getCurrentInstance, isReactive, shallowRef, useSlots } from 'vue'
import DropdownMenu from './components/DropdownMenu.vue'
import { useCellSlots } from './composables/useCellSlots'
import { useColumnVisibility } from './composables/useColumnVisibility'
import { useDataTable } from './composables/useDataTable'
import { useFilters } from './composables/useFilters'
import { useRequest } from './composables/useRequest'
import { useSelection } from './composables/useSelection'
import { format, isPlainObject } from './helpers'
import { DatatableIcon } from './icons'
import { datatableProps, useSettings } from './props'
import { useRowActionMenus } from './rowActions'

defineOptions({ name: 'Vue3Datatable' })

const props = defineProps(datatableProps)
const emit = defineEmits([
  'ready', 'draw', 'error', 'action', 'filter-change',
  'update:selected', 'update:filterValues', 'update:dateRange', 'update:hiddenColumns'
])

const slots = useSlots()
const instance = getCurrentInstance()
const settings = useSettings(props)
const api = shallowRef(null)
const getApi = () => api.value

function onError (error) {
  if (error.source === 'request') table.showLoadError()
  // an error nobody listens to must not get lost
  if (!instance.vnode.props || !instance.vnode.props.onError) console.error('[vue3-datatable]', error)
  emit('error', error)
}

const filters = useFilters(props, settings)
const request = useRequest({
  settings,
  extraParams: filters.params,
  columnCount: () => settings.value.columns.length,
  onError
})
const selection = useSelection(props, settings, getApi)
const visibility = useColumnVisibility(props, settings, getApi, onError)
const cells = useCellSlots(slots, () => isReactive(settings.value.data))
const table = useDataTable({
  settings, slots, emit, api, onError, request, filters, selection, visibility, cells
})
const actionMenus = useRowActionMenus()

const { mount, infoElement, emptyElement, pageInfo, length, searchText } = table
const { loading } = request
const { selected } = selection
const { dateRange, hasDateRange } = filters

const text = computed(() => settings.value.text)

const lengths = computed(() => {
  const { lengthMenu, options } = settings.value
  if (!lengthMenu || options.paging === false) return []
  const items = (Array.isArray(lengthMenu) ? lengthMenu : [10, 25, 50, 100]).map(item => {
    if (isPlainObject(item)) return item
    return { value: item, label: item === -1 ? text.value.all : String(item) }
  })
  // the current length must be in the list, otherwise the box is empty
  if (!items.some(item => item.value === length.value)) {
    items.push({ value: length.value, label: length.value === -1 ? text.value.all : String(length.value) })
    items.sort((a, b) => (a.value === -1) - (b.value === -1) || a.value - b.value)
  }
  return items
})

const showSearch = computed(() => settings.value.search && settings.value.options.searching !== false)
const showColumns = computed(() => settings.value.columnToggle && visibility.items.value.length > 0)

const actions = computed(() => settings.value.bulkActions.filter(action => {
  return typeof action.visible === 'function' ? action.visible(selected.value.slice()) : action.visible !== false
}))
const showBulk = computed(() => selection.hasSelection.value && (actions.value.length > 0 || Boolean(slots['bulk-actions'])))

const showToolbar = computed(() => {
  const { filters, dateFilter } = settings.value
  return Boolean(lengths.value.length || filters.length || dateFilter || showSearch.value || showColumns.value || showBulk.value ||
    slots.filters || slots['toolbar-start'] || slots['toolbar-end'])
})

const infoText = computed(() => {
  if (!pageInfo.value) return ''
  const { start, end, recordsDisplay, recordsTotal } = pageInfo.value
  const values = { start: start + 1, end, total: recordsDisplay, max: recordsTotal }
  if (settings.value.info === 'no-total') {
    return end > start ? format(text.value.infoNoTotal, values) : text.value.infoEmpty
  }
  const result = recordsDisplay ? format(text.value.info, values) : text.value.infoEmpty
  return recordsTotal === recordsDisplay ? result : `${result} ${format(text.value.infoFiltered, values)}`
})

const slotProps = computed(() => ({
  api: api.value,
  selected: selected.value,
  reload: table.reload,
  clearSelection: selection.clear
}))

function runAction (action) {
  const ids = selected.value.slice()
  emit('action', { key: action.key, ids, api: api.value })
  if (typeof action.handler === 'function') action.handler(ids, api.value)
}

function changeFilter (filter, event) {
  // the value of the option, a number stays a number
  const { value } = filter.options[event.target.selectedIndex]
  filters.setFilter(filter.key, value)
  emit('filter-change', { key: filter.key, value, values: Object.assign({}, filters.values.value) })
}

function changeDate (part, value) {
  changeRange(Object.assign(filters.emptyRange(), dateRange.value, { [part]: value }))
}

function changeRange (range) {
  const value = Object.assign(filters.emptyRange(), range)
  filters.setDateRange(value)
  emit('filter-change', { key: 'dateRange', value, values: Object.assign({}, filters.values.value) })
}

defineExpose({
  api,
  reload: table.reload,
  refresh: table.refresh,
  clearSelection: selection.clear
})
</script>

<template>
  <div
    class="v3dt"
    :class="{ 'v3dt-cards': settings.mobileCards, 'v3dt-has-bulk': showBulk }"
    :aria-busy="loading ? 'true' : 'false'"
    @change="selection.onChange"
    @click="actionMenus.onClick"
  >
    <div v-if="showToolbar" class="v3dt-toolbar">
      <div class="v3dt-toolbar-start">
        <label v-if="lengths.length" class="v3dt-length">
          <span>{{ text.show }}</span>
          <select class="v3dt-control" :value="length" @change="table.setLength(Number($event.target.value))">
            <option v-for="item in lengths" :key="item.value" :value="item.value">{{ item.label }}</option>
          </select>
          <span>{{ text.entries }}</span>
        </label>
        <slot name="toolbar-start" v-bind="slotProps" />
      </div>

      <div class="v3dt-toolbar-end">
        <div v-if="showBulk" class="v3dt-bulk">
          <span class="v3dt-bulk-count" role="status">{{ format(text.selected, { count: selected.length }) }}</span>
          <slot name="bulk-actions" v-bind="slotProps">
            <button
              v-for="action in actions"
              :key="action.key"
              type="button"
              :class="action.class || 'v3dt-button'"
              :title="action.title || action.label"
              @click="runAction(action)"
            >
              <i v-if="typeof action.icon === 'string'" :class="action.icon" aria-hidden="true" />
              <component :is="action.icon" v-else-if="action.icon" aria-hidden="true" />
              <span>{{ action.label }}</span>
            </button>
          </slot>
          <button
            type="button"
            class="v3dt-button v3dt-button-icon"
            :title="text.clearSelection"
            :aria-label="text.clearSelection"
            @click="selection.clear"
          >
            <DatatableIcon name="close" />
          </button>
        </div>

        <!-- hidden and not removed, so content of the slots keeps its state -->
        <div v-show="!showBulk" class="v3dt-filters">
          <slot
            v-if="settings.dateFilter"
            name="date-filter"
            :range="dateRange"
            :set-range="changeRange"
            :clear="() => changeRange({})"
          >
            <div class="v3dt-dates">
              <input
                type="date"
                class="v3dt-control"
                :aria-label="text.dateFrom"
                :title="text.dateFrom"
                :max="dateRange && dateRange.to"
                :value="dateRange && dateRange.from"
                @change="changeDate('from', $event.target.value)"
              >
              <span aria-hidden="true">–</span>
              <input
                type="date"
                class="v3dt-control"
                :aria-label="text.dateTo"
                :title="text.dateTo"
                :min="dateRange && dateRange.from"
                :value="dateRange && dateRange.to"
                @change="changeDate('to', $event.target.value)"
              >
              <button
                v-if="hasDateRange"
                type="button"
                class="v3dt-button v3dt-button-icon"
                :title="text.clearDates"
                :aria-label="text.clearDates"
                @click="changeRange({})"
              >
                <DatatableIcon name="close" />
              </button>
            </div>
          </slot>
          <select
            v-for="filter in filters.filters.value"
            :key="filter.key"
            class="v3dt-control v3dt-filter"
            :aria-label="filter.label || filter.key"
            @change="changeFilter(filter, $event)"
          >
            <option
              v-for="option in filter.options"
              :key="String(option.value)"
              :value="option.value"
              :selected="String(option.value) === String(filters.values.value[filter.key])"
            >
              {{ option.label }}
            </option>
          </select>
          <slot name="filters" v-bind="slotProps" />
        </div>

        <div v-if="showSearch" v-show="!showBulk" class="v3dt-search">
          <DatatableIcon name="search" />
          <input
            type="search"
            class="v3dt-control"
            :aria-label="text.searchLabel"
            :placeholder="settings.searchPlaceholder || text.search"
            :value="searchText"
            @input="table.setSearch($event.target.value)"
            @keydown.enter.prevent="table.setSearch($event.target.value, true)"
          >
        </div>

        <DropdownMenu v-if="showColumns" :label="text.columns">
          <template #button>
            <DatatableIcon name="columns" />
            <DatatableIcon name="chevron" />
          </template>
          <label v-for="item in visibility.items.value" :key="item.index" class="v3dt-menu-check">
            <input
              type="checkbox"
              :checked="item.isVisible"
              @change="visibility.toggle(item.index, $event.target.checked)"
            >
            <span>{{ item.label }}</span>
          </label>
        </DropdownMenu>
        <slot name="toolbar-end" v-bind="slotProps" />
      </div>
    </div>

    <!-- DataTables works inside this element, Vue keeps out -->
    <div ref="mount" class="v3dt-body" />

    <Teleport v-if="infoElement" :to="infoElement">
      <div role="status" aria-live="polite">
        <slot name="info" v-bind="pageInfo || {}" :text="infoText">{{ infoText }}</slot>
      </div>
    </Teleport>
    <Teleport v-if="emptyElement && $slots.empty" :to="emptyElement">
      <slot name="empty" :search="searchText" :is-filtered="Boolean(pageInfo && pageInfo.recordsTotal > 0)" />
    </Teleport>
  </div>
</template>
