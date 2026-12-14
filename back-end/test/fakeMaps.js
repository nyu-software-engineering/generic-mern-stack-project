import Map from '../models/MapModel.js'

// Map tests that store data in memory to enable running without MongoDB
export function useFakeMaps() {
  const maps = []

  const realFunctions = {
    find: Map.find,
    findOne: Map.findOne,
    create: Map.create,
    findOneAndDelete: Map.findOneAndDelete
  }

  function matches(map, filter) {
    for (const key in filter) {
      if (map[key] !== filter[key]) {
        return false
      }
    }

    return true
  }

  Map.find = async (filter) => {
    return maps.filter(map => matches(map, filter))
  }

  Map.findOne = async (filter) => {
    const found = maps.find(map => matches(map, filter))

    return found || null
  }

  Map.create = async (data) => {
    const map = { collaborators: [], ...data }

    map.save = async () => map
    map.toObject = () => JSON.parse(JSON.stringify(map))
    maps.push(map)

    return map
  }

  Map.findOneAndDelete = async (filter) => {
    const index = maps.findIndex(map => matches(map, filter))

    if (index === -1) {
      return null
    }

    return maps.splice(index, 1)[0]
  }

  return function restoreMaps() {
    Object.assign(Map, realFunctions)
  }
}
