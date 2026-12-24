import type { SourceFile } from '../engine'

/** Reads user-chosen files inside the browser. Nothing here can send data anywhere. */

export const MAX_FILE_BYTES = 2 * 1024 * 1024
export const MAX_TOTAL_BYTES = 30 * 1024 * 1024
export const MAX_FILES = 5000

export interface PickedFile {
  path: string
  file: File
}

export interface Omitted {
  /** Dependency and build folders, counted as folders. */
  folders: string[]
  /** DER certificates and key stores, which the PEM scanner cannot open. */
  certificateStores: string[]
  binary: number
  tooLarge: string[]
  overBudget: number
  unreadable: string[]
}

export interface Intake {
  files: SourceFile[]
  omitted: Omitted
}

const skippedFolder = /^(?:node_modules|bower_components|vendor|dist|build|target|out|\.git|\.svn|\.hg|\.gradle|\.idea|\.next|\.venv|venv|__pycache__)$/i
const binaryExtension = /\.(?:png|jpe?g|gif|webp|avif|ico|bmp|pdf|zip|gz|tgz|7z|rar|jar|war|ear|class|exe|dll|so|dylib|o|a|pyc|woff2?|ttf|otf|eot|mp[34]|mov|wasm|xlsx?|docx?|pptx?|hwpx?)$/i
const certificateStore = /\.(?:der|cer|crt|p12|pfx|p7b|p7c|jks|jceks|bks|keystore)$/i

/** Path up to and including the first dependency or build folder, if any. */
export function skippedFolderOf(path: string): string | undefined {
  const parts = path.split('/')
  const i = parts.slice(0, -1).findIndex(part => skippedFolder.test(part))
  return i < 0 ? undefined : parts.slice(0, i + 1).join('/')
}

/**
 * Drops the chosen folder's own name. Otherwise a project folder called "examples"
 * or "test" would make the engine skip everything inside it.
 */
export function stripCommonRoot(paths: readonly string[]): string[] {
  const root = paths[0]?.split('/')[0]
  if (!root || !paths.every(path => path.startsWith(root + '/'))) return [...paths]
  return paths.map(path => path.slice(root.length + 1))
}

/** The engine cuts paths at "#" and "?" as URL suffixes. Keep folders such as "C#" readable. */
export function safePath(path: string): string {
  return path.replaceAll('\\', '/').replaceAll('#', '＃').replaceAll('?', '？')
}

/** UTF-8, UTF-16 with a BOM, or the EUC-KR family still common in older Korean code. Null for binary data. */
export function decodeText(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes)
  if (bytes.subarray(0, 8192).includes(0)) return null
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('euc-kr').decode(bytes)
  }
}

export function pickedFromInput(list: FileList | null): PickedFile[] {
  const files = Array.from(list ?? [])
  const paths = stripCommonRoot(files.map(file => file.webkitRelativePath || file.name))
  return files.map((file, i) => ({ path: paths[i], file }))
}

/** Must be called synchronously in the drop handler: entries expire with the event. */
export function entriesFromDrop(data: DataTransfer): FileSystemEntry[] {
  return Array.from(data.items).map(item => item.webkitGetAsEntry()).filter(entry => entry !== null)
}

function readBatch(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
  return new Promise((resolve, reject) => reader.readEntries(resolve, reject))
}

export async function pickedFromEntries(entries: FileSystemEntry[]): Promise<{ picked: PickedFile[], folders: string[] }> {
  const picked: PickedFile[] = []
  const folders: string[] = []
  const pending = [...entries]
  while (pending.length && picked.length <= MAX_FILES) {
    const entry = pending.shift()!
    const path = entry.fullPath.replace(/^\//, '')
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject)).catch(() => null)
      if (file) picked.push({ path, file })
    } else if (path.includes('/') && skippedFolder.test(entry.name)) {
      folders.push(path)
    } else {
      const reader = (entry as FileSystemDirectoryEntry).createReader()
      // readEntries returns at most 100 items per call in Chromium.
      for (let batch = await readBatch(reader); batch.length; batch = await readBatch(reader)) pending.push(...batch)
    }
  }
  const all = stripCommonRoot([...picked.map(p => p.path), ...folders])
  return {
    picked: picked.map((p, i) => ({ ...p, path: all[i] })),
    folders: all.slice(picked.length),
  }
}

export async function readPicked(
  picked: readonly PickedFile[], skippedFolders: readonly string[] = [], onProgress?: (done: number, total: number) => void,
): Promise<Intake> {
  const folders = new Set(skippedFolders)
  const omitted: Omitted = { folders: [], certificateStores: [], binary: 0, tooLarge: [], overBudget: 0, unreadable: [] }
  const files: SourceFile[] = []
  let total = 0
  let done = 0
  for (const { path, file } of picked) {
    if (++done % 50 === 0) onProgress?.(done, picked.length)
    const folder = skippedFolderOf(path)
    if (folder) folders.add(folder)
    else if (binaryExtension.test(path)) omitted.binary++
    else if (file.size > MAX_FILE_BYTES) omitted.tooLarge.push(path)
    else if (files.length >= MAX_FILES || total + file.size > MAX_TOTAL_BYTES) omitted.overBudget++
    else {
      try {
        const content = decodeText(new Uint8Array(await file.arrayBuffer()))
        if (content !== null) {
          files.push({ path: safePath(path), content })
          total += file.size
        } else if (certificateStore.test(path)) omitted.certificateStores.push(path)
        else omitted.binary++
      } catch {
        omitted.unreadable.push(path)
      }
    }
  }
  omitted.folders = [...folders]
  return { files, omitted }
}

export function saveJson(name: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
