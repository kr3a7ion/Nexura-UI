import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      // Alias @ to the src directory
      '@': path.resolve(__dirname, './src'),
    },
  },

  // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
  assetsInclude: ['**/*.svg', '**/*.csv'],
  build: {
    rollupOptions: {
      output: {
        onlyExplicitManualChunks: true,
        // Libraries only. The app's own files import each other in circles, which works in one file but not split by hand:
        // a piece then runs before the one it needs and the published page stays blank.
        manualChunks(id) {
          const moduleId = id.replaceAll('\\', '/')

          if (moduleId.includes('commonjsHelpers.js')) return 'vendor-react'

          if (moduleId.includes('/node_modules/')) {
            // The full folder: @floating-ui/react-dom must not land here, or this piece needs the whole app and the tablet loads it.
            if (moduleId.includes('/@phosphor-icons/') || moduleId.includes('/lucide-react/')) return 'vendor-icons'
            if (moduleId.includes('/node_modules/react-dom/') || moduleId.includes('/node_modules/scheduler/')) return 'vendor-react-dom'
            if (moduleId.includes('/node_modules/react/')) return 'vendor-react'
          }
        },
      },
    },
  },
})
