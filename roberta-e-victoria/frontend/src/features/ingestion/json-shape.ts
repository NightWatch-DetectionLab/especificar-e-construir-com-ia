export type JsonObject = Record<string, unknown>

export function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function hasOnlyKeys(value: JsonObject, keys: readonly string[]) {
  return Object.keys(value).every((key) => keys.includes(key))
}
