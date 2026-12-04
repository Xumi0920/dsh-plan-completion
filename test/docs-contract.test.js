import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  BUDGETS,
  checkAgentBudget,
  checkMarkdownStructure,
  checkRepo,
  checkVolatileClaims,
  countH1,
  historicalTagLinks,
  missingLocalLinks
} from '../scripts/check-docs.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))

test('current repository satisfies the executable documentation contract', () => {
  const result = checkRepo(root)
  assert.equal(result.ok, true, JSON.stringify(result.errors, null, 2))
  assert.ok(result.files >= 10)
})

test('H1 counting ignores fenced command comments', () => {
  const content = '# Title\n\n```powershell\n# 1) a comment\n# 2) another\n```\n\n## Section\n'
  assert.equal(countH1(content), 1)
  const bad = '# One\n\n# Two\n'
  assert.equal(countH1(bad), 2)
})

test('historical tag URLs are rejected while relative archive links pass', () => {
  const bad = 'See https://github.com/Xumi0920/dsh-plan-completion/tree/v0.3.0/docs'
  assert.equal(historicalTagLinks(bad).length, 1)
  assert.equal(historicalTagLinks('[archive](docs/experiment-archive.md)').length, 0)
})

test('missing local links are reported and existing links resolve', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'dpc-docs-links-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await writeFile(join(dir, 'present.md'), '# Present\n')
  assert.deepEqual(missingLocalLinks(dir, 'x.md', '[ok](present.md) [bad](absent.md)'), ['absent.md'])
})

test('structure checker catches duplicate H1, odd fences, CRLF and trailing whitespace', () => {
  const files = [
    { path: 'a.md', content: '# One\n\n# Two\n' },
    { path: 'b.md', content: '# B\n\n```\ncode\n' },
    { path: 'c.md', content: '# C\r\n\r\ntext  \r\n' }
  ]
  const messages = checkMarkdownStructure(files).map((error) => error.message).join('\n')
  assert.match(messages, /exactly one H1/)
  assert.match(messages, /unbalanced code fences/)
  assert.match(messages, /CRLF/)
  assert.match(messages, /trailing whitespace/)
})

test('agent budget rejects oversized files and restated CI commands', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'dpc-agent-budget-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await writeFile(join(dir, 'AGENTS.md'), `# Agents\n\n${'x'.repeat(BUDGETS.agents)}\n\nRun npm test.\n`)
  await writeFile(join(dir, 'CONTRIBUTING.md'), '# Contributing\n')
  const rules = checkAgentBudget(dir).map((error) => error.message).join('\n')
  assert.match(rules, /budget/)
  assert.match(rules, /restates a CI command/)
})

test('volatile README claims are rejected', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'dpc-volatile-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await writeFile(join(dir, 'README.md'), '# R\n\n292/292 PASS\n57 files / 6 exports\n[![tests](https://img.shields.io/badge/tests-292%20pass)](x)\n')
  const messages = checkVolatileClaims(dir).map((error) => error.message).join('\n')
  assert.match(messages, /test count/)
  assert.match(messages, /package counts/)
  assert.match(messages, /test count badge/)
})
