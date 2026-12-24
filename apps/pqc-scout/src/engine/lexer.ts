import { CERT_BEGIN } from './certificates'
import { parseAlgorithm } from './algorithms'
import type { ExclusionReason } from './types'

export interface Token {
  kind: 'word' | 'string' | 'symbol' | 'certificate'
  value: string
  line: number
  /** Index of the innermost open call parenthesis, or -1. */
  parent: number
  /** Matching delimiter index, or -1 for unmatched tokens. */
  end: number
  /** The curve has already been reported on its owning generator. */
  boundCurve?: boolean
}

export type Reject = (line: number, reason: ExclusionReason) => void

export function excludedPath(path: string): 'test-path' | 'documentation-path' | undefined {
  if (/(?:^|\/)(?:__tests__|tests?|specs?|fixtures?|testdata|mocks?|__mocks__)(?:\/|$)/i.test(path)
    || /(?:^|\/)(?:test_|spec_)[^/]+$|[._-](?:spec|test)s?\.[^/]+$|(?:Test|Tests|Spec)\.(?:java|kt|cs)$/.test(path)) return 'test-path'
  if (/(?:^|\/)(?:docs?|documentation|examples?|readme(?:\.[^/]*)?)(?:\/|$)|\.(?:mdx?|rst|adoc)$/i.test(path)) return 'documentation-path'
}

export function rejectedReason(value: string): ExclusionReason | undefined {
  if (/^aria-(?:label|labelledby|describedby|hidden|expanded|live|controls|role|checked|disabled|selected|current|pressed|haspopup|atomic|busy|required|invalid|modal|valuetext|valuenow)$/i.test(value)) return 'html-attribute'
  if (/^seed$/i.test(value)) return 'non-crypto-seed'
  if (/^(?:rsa|ecdsa|dsa|ecc|aria|seed|lea|des|md5|rc4|sha1|aes)[_-](?:doc|example|sample|test|note|help|readme|label)\w*$/i.test(value)) return 'identifier'
  if (parseAlgorithm(value) && !/^(?:ec|dh)$/.test(value)) return 'unrelated-context'
}

const words = /[a-z0-9_$]+(?:-[a-z0-9_$]+)*\+?/gi

/** Count candidate tokens in discarded text without retaining the text in the report. */
export function countDiscarded(text: string, firstLine: number, reason: ExclusionReason, reject: Reject) {
  let line = firstLine
  for (const row of text.split('\n')) {
    for (const match of row.matchAll(words)) {
      if (rejectedReason(match[0])) reject(line, reason)
    }
    line++
  }
}

const word = /(?:NTRU\+|[\p{L}\p{N}_$]+(?:-[\p{L}\p{N}_$]+)*)/iuy
const pemStart = /-----BEGIN ([\w -]{1,80})-----/y
const privateLabel = /-----BEGIN (?:[\w-]+ )*PRIVATE KEY-----/

function lineCount(text: string, start: number, end: number): number {
  let count = 0
  for (let i = start; i < end; i++) if (text.charCodeAt(i) === 10) count++
  return count
}

function regexEnd(text: string, start: number): number {
  let inClass = false
  for (let j = start + 1; j < text.length && text[j] !== '\n'; j++) {
    if (text[j] === '\\') j++
    else if (text[j] === '[') inClass = true
    else if (text[j] === ']') inClass = false
    else if (text[j] === '/' && !inClass) return j + 1
  }
  return -1
}

/**
 * Lexer for source, markup, and server configuration. Quoted URLs and comment
 * delimiters stay inside their string. Comments never reach the code rules.
 */
export function tokenize(text: string, reject: Reject): Token[] {
  const tokens: Token[] = []
  const calls: number[] = []
  let i = 0
  let line = 1
  function push(kind: Token['kind'], value: string) {
    const token = { kind, value, line, parent: calls.at(-1) ?? -1, end: -1 }
    if (kind === 'symbol' && value === '(') calls.push(tokens.length)
    if (kind === 'symbol' && value === ')') {
      const open = calls.pop()
      if (open !== undefined) tokens[open].end = tokens.length
    }
    tokens.push(token)
  }

  while (i < text.length) {
    const ch = text[i]
    if (/\s/.test(ch)) {
      if (ch === '\n') line++
      i++
      continue
    }
    if (ch === '-' && text.startsWith('-----BEGIN ', i)) {
      pemStart.lastIndex = i
      const label = pemStart.exec(text)?.[1]
      if (label) {
        const close = '-----END ' + label + '-----'
        const end = text.indexOf(close, i)
        let next = end < 0 ? text.length : end + close.length
        if (label === 'CERTIFICATE') {
          const following = text.indexOf(CERT_BEGIN, i + CERT_BEGIN.length)
          if (following >= 0 && following < next) next = following
          push('certificate', next - i <= 2_000_100 ? text.slice(i, next) : '')
        }
        line += lineCount(text, i, next)
        i = next
        continue
      }
    }

    const close = text.startsWith('<!--', i) ? '-->' : text.startsWith('/*', i) ? '*/'
      : text.startsWith('//', i) || ch === '#' ? '\n' : undefined
    if (close) {
      const end = text.indexOf(close, i + (close === '-->' ? 4 : close === '*/' ? 2 : 1))
      const next = end < 0 ? text.length : end + close.length
      countDiscarded(text.slice(i, next), line, 'comment', reject)
      line += lineCount(text, i, next)
      i = next
      continue
    }

    // A regex literal can contain an entire API example. Do not execute the pattern.
    if (ch === '/' && /^(?:=|:|,|\(|;|\[|return)$/.test(tokens.at(-1)?.value ?? '')) {
      const end = regexEnd(text, i)
      if (end >= 0) {
        countDiscarded(text.slice(i, end), line, 'unrelated-context', reject)
        i = end
        continue
      }
    }

    if (ch === '"' || ch === "'" || ch.charCodeAt(0) === 96) {
      const delimiter = text.startsWith(ch.repeat(3), i) ? ch.repeat(3) : ch
      const start = i + delimiter.length
      let end = start
      while (end < text.length && !text.startsWith(delimiter, end)) {
        if (text[end] === '\n' && delimiter.length === 1 && ch.charCodeAt(0) !== 96) break
        end += text[end] === '\\' ? 2 : 1
      }
      const value = text.slice(start, end)
      if (value.includes(CERT_BEGIN) && !privateLabel.test(value)) {
        push('certificate', value.replaceAll('\\n', '\n'))
      } else {
        // Long literals cannot be algorithm names. Avoid retaining data blobs.
        push('string', value.length <= 256 && !privateLabel.test(value) ? value : '')
      }
      line += lineCount(text, i, end)
      i = end + (text.startsWith(delimiter, end) ? delimiter.length : 0)
      continue
    }
    word.lastIndex = i
    const match = word.exec(text)
    if (match) {
      push('word', match[0])
      i += match[0].length
    } else {
      push('symbol', ch)
      i++
    }
  }
  return tokens
}
