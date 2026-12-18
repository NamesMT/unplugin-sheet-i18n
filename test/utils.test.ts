import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { outputFileSync, scanFiles, transformToI18n } from '~/utils'

it('appends the actual text and only the selected binary view', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sheet-'))
  try {
    const file = join(dir, 'out.txt')
    outputFileSync(file, 'a')
    outputFileSync(file, 'b', { mergeContent: true })
    outputFileSync(file, new DataView(new Uint8Array([0, 99, 0]).buffer, 1, 1), { mergeContent: true })
    expect(readFileSync(file, 'utf8')).toBe('abc')
  }
  finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

it('skips absent translations before replacing punctuation spaces', () => {
  const rows = [{ key: 'a' }, { key: 'b', fr: 'Oui !' }]
  expect(transformToI18n(rows, 'key', 'fr', 'flat', { replacePunctuationSpace: true })).toEqual({ b: 'Oui\u00A0!' })
})

it('keeps prototype names as ordinary keys in flat and nested output', () => {
  const flat = transformToI18n([{ key: '__proto__', en: 'value' }], 'key', 'en', 'flat')
  expect(JSON.stringify(flat)).toBe('{"__proto__":"value"}')
  const nested = transformToI18n([{ key: 'constructor.label', en: 'title' }], 'key', 'en', 'nested')
  expect(nested).toEqual({ constructor: { label: 'title' } })
  expect(Object.getPrototypeOf(nested)).toBe(Object.prototype)
})

it('reads only own fields, including dotted column names', () => {
  const rows = [{ key: 'hello', data: { en: 'hi' } }]
  expect(transformToI18n(rows, 'key', 'data.en', 'nested')).toEqual({ hello: 'hi' })
  expect(transformToI18n(rows, 'key', 'toString', 'nested')).toEqual({})
})

it('filters project files without traversing Git metadata or dependencies', () => {
  const root = mkdtempSync(join(tmpdir(), 'sheet-scan-'))
  try {
    for (const dir of ['src', 'src/node_modules/pkg', '.git']) {
      mkdirSync(join(root, dir), { recursive: true })
      writeFileSync(join(root, dir, 'i18n.csv'), 'KEY,en')
    }
    writeFileSync(join(root, 'other.csv'), '')
    const seen: string[] = []
    const inputs = scanFiles(root, (file) => {
      seen.push(file)
      return file.endsWith('i18n.csv')
    })
    expect(inputs).toEqual([join(root, 'src', 'i18n.csv')])
    expect(seen).toHaveLength(2)
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})
