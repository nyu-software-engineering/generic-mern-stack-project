// Keep failed edits so the next save can retry them instead of losing them.
export function createSaveQueue(write) {
  let tail = Promise.resolve()
  const unsaved = new Map()

  function save(id, changes) {
    const result = tail.then(async () => {
      const payload = { ...unsaved.get(id), ...changes }
      unsaved.set(id, payload)
      await write(id, payload)
      unsaved.delete(id)
    })
    tail = result.catch(() => {})
    return result
  }

  return {
    save,
    wait: () => tail,
    pending: (id) => unsaved.get(id),
  }
}
