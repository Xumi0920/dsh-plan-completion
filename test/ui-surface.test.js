import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')

test('client-side code only imports React from the host', () => {
  const requires = [...client.matchAll(/\brequire\(\s*(['"])([^'"]+)\1\s*\)/g)].map((match) => match[2])
  assert.deepEqual([...new Set(requires)], ['react'])
})

test('client never mutates the host document body', () => {
  const mutations = [
    /document\.body\s*\.\s*(?:style|classList|appendChild|append|prepend|removeChild|remove|innerHTML|outerHTML|setAttribute|insertBefore)\b/,
    /document\.body\s*\.\s*(?:replaceChildren|toggleAttribute|addEventListener)\b/
  ]
  for (const pattern of mutations) assert.doesNotMatch(client, pattern)
})

test('client talks only to same-origin /plan-completion routes', () => {
  const literals = [...client.matchAll(/fetch\(\s*(['"])([^'"]+)\1/g)].map((match) => match[2])
  assert.ok(literals.length > 0)
  for (const url of literals) assert.match(url, /^\/plan-completion\//)
  assert.doesNotMatch(client, /fetch\(\s*(['"])https?:/i)
  const paths = [...client.matchAll(/const\s+\w+_PATH\s*=\s*(['"])([^'"]+)\1/g)].map((match) => match[2])
  for (const path of paths) assert.match(path, /^\/plan-completion\//)
})
