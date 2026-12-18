import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { outputFileSync, transformToI18n } from '~/utils'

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
