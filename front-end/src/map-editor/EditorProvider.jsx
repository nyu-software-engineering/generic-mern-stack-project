import { useCallback, useMemo, useRef, useState } from 'react'
import { EditorContext } from './editorContext'
import { DEFAULT_MAP, getMapFor } from './editorData'
import api from '../api'
import { createSaveQueue } from './saveQueue.js'

export default function EditorProvider({ children }) {
  const [map, setMap] = useState(DEFAULT_MAP)
  const [saveError, setSaveError] = useState('')
  const currentId = useRef('demo-world')
  const version = useRef(0)
  const saves = useRef(null)
  if (saves.current == null) {
    saves.current = createSaveQueue((id, changes) => api('/maps/' + id, { method: 'POST', body: changes }))
  }

  const updateMap = useCallback((changes) => {
    setMap((current) => ({ ...current, ...changes }))
    setSaveError('')
    version.current++
    const id = currentId.current
    if (id !== 'demo-world') {
      saves.current.save(id, changes).then(() => {
        if (currentId.current === id) setSaveError('')
      }).catch((error) => { if (currentId.current === id) setSaveError(error.message) })
    }
  }, [])

  const openMap = useCallback((selectedMap) => {
    if (!selectedMap) return
    const id = String(selectedMap.id ?? selectedMap.number ?? selectedMap.name ?? 'demo-world')
    currentId.current = id
    setSaveError('')
    const loaded = ++version.current
    setMap(getMapFor({ ...selectedMap, ...saves.current.pending(id) }))
    if (id !== 'demo-world') {
      saves.current.wait().then(() => api('/maps/' + id)).then((saved) => {
        if (currentId.current === id && loaded === version.current) {
          setMap(getMapFor({ ...saved, ...saves.current.pending(id) }))
          if (saves.current.pending(id)) setSaveError('Some changes have not been saved. Edit the map to retry.')
        }
      }).catch((error) => {
        if (currentId.current === id && loaded === version.current) setSaveError(error.message)
      })
    }
  }, [])

  const editor = useMemo(() => ({ map, saveError, updateMap, openMap }), [map, saveError, updateMap, openMap])

  return <EditorContext.Provider value={editor}>{children}</EditorContext.Provider>
}
