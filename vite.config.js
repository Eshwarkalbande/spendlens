import { defineConfig } from 'vite'

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/spendlens/' : '/',
  server: {
    fs: {
      // Keep Vite's default exclusions and keep generated files off the dev server.
      deny: [
        '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc',
        '.yarnrc.yml', '**/.git/**', '**/data/**',
      ],
    },
  },
}))
