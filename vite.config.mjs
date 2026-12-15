import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  build: {
    lib: {
      entry: 'src/index.js',
      name: 'Vue3Datatable',
      formats: ['es', 'umd'],
      fileName: format => format === 'es' ? 'vue3-datatable.mjs' : 'vue3-datatable.umd.js'
    },
    rollupOptions: {
      external: ['vue', 'datatables.net'],
      output: {
        exports: 'named',
        globals: { vue: 'Vue', 'datatables.net': 'DataTable' }
      }
    }
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.spec.js']
  }
})
