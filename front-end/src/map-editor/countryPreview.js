// Match the API's country codes to the boundaries our map can actually draw.
export function buildCountryPreview(answer, mapCountries) {
  if (!Array.isArray(answer?.selectedCountries) || typeof answer.description !== 'string') {
    throw new Error('The AI returned an invalid map result.')
  }

  const countriesById = new Map(mapCountries.map((country) => [country.id, country.properties.name]))
  const selectedCountries = [...new Set(answer.selectedCountries)]
    .filter((id) => countriesById.has(id))

  return {
    description: answer.description,
    selectedCountries,
    countryNames: selectedCountries.map((id) => countriesById.get(id)),
  }
}
