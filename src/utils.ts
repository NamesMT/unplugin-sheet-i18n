import type { WriteFileOptions } from 'node:fs'
import type { Options } from './types'
import { Buffer } from 'node:buffer'
import * as fs from 'node:fs'
import { utils, readFile as xlsxReadFile } from '@e965/xlsx'
import { defu } from 'defu'
import Papa from 'papaparse'
import path from 'pathe'
import { readField, writeField } from './fields'
import { logger } from './logger'

export function outputFileSync(
  filepath: string,
  data: string | NodeJS.ArrayBufferView,
  options?: WriteFileOptions & {
    /**
     * Perform a json deep merge if file already exists
     * Explicitly set to `true` if you want to perform a simple concatenate for other file types
     */
    mergeContent?: boolean | 'json'
  },
) {
  // Ensure directory exists
  const dir = path.dirname(filepath)
  if (!fs.existsSync(dir))
    fs.mkdirSync(dir, { recursive: true })

  // Perform mergeContent
  if (options?.mergeContent && fs.existsSync(filepath)) {
    // special deep merger for json
    if (filepath.endsWith('.json')) {
      if (typeof data !== 'string')
        throw new Error('Please provide `data` as a JSON stringified object')

      data = JSON.stringify(defu(JSON.parse(data), JSON.parse(fs.readFileSync(filepath).toString())), undefined, 2)
    }
    // simple concat for other files
    else if (options.mergeContent === true) {
      const bytes = typeof data === 'string'
        ? Buffer.from(data, typeof options === 'string' ? options : options.encoding ?? 'utf8')
        : new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
      data = Buffer.concat([fs.readFileSync(filepath), bytes])
    }
  }

  // Write the file
  fs.writeFileSync(filepath, data, options)
}

const mergeStore: Record<string, boolean> = {}
/**
 * Wrapper for `outputFileSync()` that will do a normal write the first time the file is encountered in the node process, and `mergeContent` for future writes
 */
export function outputWriteMerge(
  filepath: string,
  data: string | NodeJS.ArrayBufferView,
  options?: Exclude<WriteFileOptions, BufferEncoding> & {
    /**
     * Perform a json deep merge if file already exists
     * Explicitly set to `true` if you want to perform a simple concatenate for other file types
     */
    mergeContent?: boolean | 'json'
  },
) {
  const allowMerge = Boolean(mergeStore[filepath])
  mergeStore[filepath] = true

  return outputFileSync(filepath, data, { ...options, mergeContent: allowMerge && (options?.mergeContent ?? true) })
}

export function replacePunctuationSpace(str: string) {
  return str.replaceAll(/ ([!$%:;?+-])/g, '\xA0$1')
}

export function isEmptyCell(cellValue: string, quoteChar: string = '"') {
  return !cellValue || (
    quoteChar && cellValue === quoteChar.repeat(2)
  )
}

/**
 * This function read a local file and returns toString of that file (a.k.a csvString)
 */
export function readCsvFile(file: string) {
  return fs.readFileSync(file).toString()
}

/**
 * This function reads a xlsx file, combining all worksheets into one, convert and returns a csvString
 * 
 * Requires `set_fs` from `sheetjs` to be initialized
 */
export function readXlsxFile(file: string) {
  // options is no longer used because of v0.2.2 revert

  const workbook = xlsxReadFile(file)

  let json: Record<string, any>[] = []
  for (const sheet of Object.values(workbook.Sheets))
    json = json.concat(utils.sheet_to_json(sheet))

  const toCsv = utils.sheet_to_csv(utils.json_to_sheet(json), { FS: Papa.RECORD_SEP, RS: '\r\n' })

  return toCsv
}

// Collect inputs before conversion so generated files never join the same scan.
export function scanFiles(dir: string, include: (file: string) => boolean) {
  const files: string[] = []

  function visit(directory: string) {
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(directory, { withFileTypes: true })
    }
    catch (error) {
      logger.error(`Error: ${(error as Error).message}`)
      return
    }

    for (const entry of entries) {
      const file = path.join(directory, entry.name)
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules' && entry.name !== '.git')
          visit(file)
      }
      else if ((entry.isFile() || entry.isSymbolicLink()) && include(file)) {
        files.push(file)
      }
    }
  }

  visit(dir)
  return files
}

// Build an i18n-compatible object based on an array of objects with provided key/value column
export function transformToI18n(array: Record<any, any>[], keyCol: string, valueCol: string, keyStyle: Options['keyStyle'], options: { replacePunctuationSpace?: boolean } = {}) {
  const obj = {} as Record<any, any>
  array.forEach((item) => {
    const k = readField(item, keyCol)
    const value = readField(item, valueCol)

    // Skip cells with empty value for a proper fallback
    if (isEmptyCell(value))
      return

    const v = options.replacePunctuationSpace ? replacePunctuationSpace(value) : value
    const keys = keyStyle === 'nested' ? String(k).split('.') : [String(k)]
    if (!writeField(obj, keys, v))
      logger.error(`[sheetI18n] nested key conflict: '${k}', consider using flat keyStyle.`)
  })

  return obj
}
