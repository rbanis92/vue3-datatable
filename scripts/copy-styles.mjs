import { copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const path = relative => fileURLToPath(new URL(relative, import.meta.url))

copyFileSync(path('../src/styles/vue3-datatable.css'), path('../dist/vue3-datatable.css'))
console.log('dist/vue3-datatable.css')
