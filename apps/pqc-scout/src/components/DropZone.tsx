import { useState } from 'react'
import type { ReactNode } from 'react'

/** Highlights while something is dragged over it and hands over the raw drop data. */
export function DropZone({ onDrop, children }: { onDrop: (data: DataTransfer) => void, children: ReactNode }) {
  const [over, setOver] = useState(false)
  return (
    <div
      className={'dropzone' + (over ? ' over' : '')}
      onDragOver={e => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={e => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false)
      }}
      onDrop={e => {
        e.preventDefault()
        setOver(false)
        onDrop(e.dataTransfer)
      }}
    >
      {children}
    </div>
  )
}

/** A real file input covered by its label, so it stays reachable by keyboard. */
export function FileButton({ id, label, folder, accept, multiple, onPick }: {
  id: string, label: string, folder?: boolean, accept?: string, multiple?: boolean, onPick: (files: FileList | null) => void
}) {
  return (
    <span className="file-button">
      <input id={id} type="file" className="sr-only" accept={accept} multiple={multiple || folder}
        webkitdirectory={folder ? '' : undefined}
        onChange={e => {
          onPick(e.target.files)
          // Allows choosing the same file again after editing it. The handler has already copied the list.
          e.target.value = ''
        }} />
      <label htmlFor={id} className="btn">{label}</label>
    </span>
  )
}
