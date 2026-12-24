import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const pages = process.argv.includes('--pages')
const out = resolve(root, pages ? 'dist/tool-5' : 'dist/PQC-Lab')
for (const slug of ['diag-radar','pqc-scout','tsa-lab','hub']) {
  const src = resolve(root, 'apps',slug,slug==='hub'?'':'dist','index.html')
  let html = await readFile(src, 'utf8')
  if (slug==='diag-radar') {
    // Use platform fonts in the offline edition.
    html=html.replace(/<link\s+rel="(?:preconnect|stylesheet)"\s+href="https:\/\/[^"]+"[^>]*>/g,'')
  }
  if (/<script[^>]*\ssrc=|<link[^>]*rel="stylesheet"/i.test(html)) throw new Error('External resource in '+slug)
  if (slug==='hub') {
    html=html.replaceAll('href="../','href="./')
    for (const app of ['diag-radar', 'pqc-scout', 'tsa-lab']) {
      const href = './' + app + '/index.html'
      if (!html.includes('href="' + href + '"')) throw new Error('Missing link to ' + app)
      await readFile(resolve(out,app,'index.html'))
      if (pages) html = html.replaceAll(href, './' + app + '/')
    }
  }
  const folder=slug==='hub'?out:resolve(out,slug)
  await mkdir(folder,{recursive:true})
  await writeFile(resolve(folder,'index.html'),html)
}
console.log(resolve(out,'index.html'))
