import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const name = 'unplugin-sheet-i18n'
assert.equal(typeof require(name).createContext, 'function')
assert.equal(typeof (await import(name)).createContext, 'function')

for (const adapter of ['vite', 'webpack', 'esbuild', 'rollup', 'nuxt']) {
  const entry = `${name}/${adapter}`
  assert.equal(typeof require(entry), 'function', entry)
  assert.equal(typeof (await import(entry)).default, 'function', entry)
}
