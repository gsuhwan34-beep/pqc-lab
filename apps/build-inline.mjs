import { mkdir, readFile, writeFile } from 'node:fs/promises'

const [html, css, logic, ui] = await Promise.all(
  ['index.html', 'style.css', 'logic.js', 'ui.js'].map(file => readFile(file, 'utf8')),
)

// Keep logic.js private names separate from the UI in the single offline module.
const names = []
const body = logic.replace(/^export (const|function) (\w+)/gm, (_, kind, name) => {
  names.push(name)
  return `${kind} ${name}`
})
const namedImport = /^\s*import\s*\{([^}]+)\}\s*from\s*['"]\.\/logic\.js['"];?/gm
const bindings = []
const main = ui.replace(namedImport, (_, list) => {
  for (const item of list.split(',')) {
    if (!item.trim()) continue
    const [name, alias] = item.trim().split(/\s+as\s+/)
    if (!names.includes(name)) throw new Error(`Unknown logic.js export: ${name}`)
    bindings.push(alias ? `${name}: ${alias}` : name)
  }
  return ''
})
if (!bindings.length) throw new Error('Expected a named import from ./logic.js in ui.js')
const script = `const { ${bindings.join(', ')} } = (() => {
${body}
return { ${names.join(', ')} }
})();
${main}`

const styleTag = /<link\s+rel="stylesheet"\s+href="\.\/style\.css"\s*\/?>/
const scriptTag = /<script\s+type="module"\s+src="\.\/ui\.js"\s*>\s*<\/script>/
if (!styleTag.test(html) || !scriptTag.test(html)) throw new Error('Missing style.css or ui.js tag in index.html')
const output = html
  .replace(styleTag, () => `<style>\n${css.replace(/<\/style/gi, '<\\/style')}\n</style>`)
  .replace(scriptTag, () => `<script type="module">\n${script.replace(/<\/script/gi, '<\\/script')}\n</script>`)

await mkdir('dist', { recursive: true })
await writeFile('dist/index.html', output)
console.log('Built dist/index.html')
