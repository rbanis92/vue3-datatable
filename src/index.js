import { DEFAULTS_KEY } from './constants'
import Vue3Datatable from './Vue3Datatable.vue'

export const DatatablePlugin = {
  install (app, options = {}) {
    app.provide(DEFAULTS_KEY, options.defaults || {})
    app.component('Vue3Datatable', Vue3Datatable)
  }
}

export { Vue3Datatable }
export default Vue3Datatable
