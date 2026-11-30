import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Custom domain (rapidfire.care) and local preview both serve from site root.
// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react()],
  optimizeDeps: {
    include: [
      'three',
      '@react-three/fiber',
      '@react-three/drei',
      'three/addons/loaders/STLLoader.js',
      'three/addons/loaders/GLTFLoader.js',
      'three/addons/loaders/OBJLoader.js',
      'three/addons/utils/BufferGeometryUtils.js',
    ],
  },
})
