// Spreadsheet headers and translation keys can also be Object prototype names.
export function readField(row: Record<string, any>, path: string | string[]) {
  let value: any = row
  for (const key of typeof path === 'string' ? path.split('.') : path) {
    if (value == null || !Object.hasOwn(value, key))
      return undefined
    value = value[key]
  }
  return value
}

export function writeField(row: Record<string, any>, path: string | string[], value: unknown) {
  const keys = typeof path === 'string' ? path.split('.') : path
  let target = row
  for (const [index, key] of keys.entries()) {
    const last = index === keys.length - 1
    if (last || !Object.hasOwn(target, key) || target[key] == null) {
      Object.defineProperty(target, key, {
        value: last ? value : {},
        enumerable: true,
        configurable: true,
        writable: true,
      })
    }
    if (!last) {
      if (typeof target[key] !== 'object')
        return false
      target = target[key]
    }
  }
  return true
}
