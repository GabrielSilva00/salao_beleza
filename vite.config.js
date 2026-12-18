import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import availability from './api/availability.js'
import teamSession from './api/team-session.js'

function localApi(server) {
  server.middlewares.use('/api/availability', availability)
  server.middlewares.use('/api/team-session', teamSession)
}

export default defineConfig({
  plugins: [react(), { name: 'local-api', configureServer: localApi, configurePreviewServer: localApi }],
})
