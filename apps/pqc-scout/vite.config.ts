import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { createHash } from 'node:crypto'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), viteSingleFile(), {
    name: 'scout-inline-csp',
    enforce: 'post',
    generateBundle: { order: 'post', handler(_, bundle) {
      const page = bundle['index.html']
      if (page?.type !== 'asset' || typeof page.source !== 'string') throw new Error('Missing HTML')
      // Hash the final inlined bundles, keeping the offline file usable without unsafe-inline.
      let html = page.source.replace(/\r\n?/g, '\n')
      for (const tag of ['script', 'style']) {
        const matches = [...html.matchAll(new RegExp('<' + tag + '\\b[^>]*>([\\s\\S]*?)</' + tag + '>', 'gi'))]
        const hashes = matches.map(m => "'sha256-" + createHash('sha256').update(m[1]).digest('base64') + "'")
        const directive = tag + "-src 'self'"
        if (!hashes.length || !html.includes(directive)) throw new Error('Missing CSP directive or inline ' + tag)
        html = html.replace(directive, tag + '-src ' + hashes.join(' '))
      }
      page.source = html
    }},
  }],
})
