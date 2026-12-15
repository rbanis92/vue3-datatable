import { createApp } from 'vue'
import 'datatables.net-buttons'
import 'datatables.net-buttons/js/buttons.html5.mjs'
import { DatatablePlugin } from '../src'
import '../src/styles/vue3-datatable.css'
import App from './App.vue'

createApp(App).use(DatatablePlugin).mount('#app')
