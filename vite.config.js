import { defineConfig } from 'vite'

export default defineConfig({
    build: {
        rollupOptions: {
            input: {
                main: 'index.html',
                register: 'register.html',
                dashboard: 'dashboard.html',
                inventory: 'inventory.html',
                reader: 'reader.html',
                reports: 'reports.html',
                accounts: 'accounts.html',
                settings: 'settings.html',
                recovery: 'recovery.html',
            }
        }
    },
    server: {
        open: '/index.html' // Open login page by default
    }
})
