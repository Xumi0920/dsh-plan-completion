#!/usr/bin/env node
/**
 * Executable contract for agent-facing / repository documentation.
 *
 * Every rule here replaces prose that used to live in AGENTS.md, CONTRIBUTING.md
 * or release checklists. The prose is deleted; this script (and its tests) is
 * the source of truth. Run via `npm run check:docs` (wired into CI).
 *
 * Rules:
 *  - one version across package/client/README/CHANGELOG/current-version docs
 *  - Markdown structure: LF, final newline, single H1, balanced fences
 *  - local Markdown links resolve; no hard-coded historical tag URLs
 *  - private design entry stays a short pinned pointer (not a duplicated spec)
 *  - root agent instructions stay under budget and do not restate CI commands
 *  - README keeps the user-facing install/preview/shortcuts/config/navigation surface
 *  - release invariants: debug routes off, no debugDir, no absolute local paths
 *  - no volatile test/file counts in README (they go stale; CI badge is live)
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export const BUDGETS = {
  agents: 400,
  contributing: 2400,
  designEntryLines: 25
}

export function markdownFiles(root = ROOT) {
  const docs = readdirSync(join(root, 'docs'), { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => `docs/${entry.name}`)
    .sort()
  return ['README.md', 'AGENTS.md', 'CONTRIBUTING.md', ...docs]
}

function read(root, file) {
  return readFileSync(join(root, file), 'utf8')
}

/** Count H1 headings outside fenced code blocks. */
export function countH1(content) {
  let inFence = false
  let h1 = 0
  for (const line of content.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) { inFence = !inFence; continue }
    if (!inFence && /^#\s+/.test(line)) h1 += 1
  }
  return h1
}

/** Return local Markdown link targets that do not resolve. */
export function missingLocalLinks(root, file, content) {
  const base = dirname(join(root, file))
  const missing = []
  for (const match of content.matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)) {
    const target = match[1]
    if (/^https?:\/\//i.test(target) || /^(mailto:|#)/i.test(target)) continue
    const resolved = resolve(base, decodeURI(target.replace(/#.*$/, '')))
    if (!existsSync(resolved)) missing.push(target)
  }
  return [...new Set(missing)]
}

/** Hard-coded historical tag tree/blob links (they rot when tags are replaced). */
export function historicalTagLinks(content) {
  return [...content.matchAll(/https:\/\/github\.com\/Xumi0920\/dsh-plan-completion\/(?:tree|blob)\/v\d[^\s)]*/g)].map((m) => m[0])
}

export function checkMarkdownStructure(files) {
  const errors = []
  for (const { path, content } of files) {
    const fail = (message) => errors.push({ rule: 'markdown-structure', file: path, message })
    if (content.includes('\r')) fail('uses CRLF; repository is LF-only')
    if (!content.endsWith('\n')) fail('missing final newline')
    const lines = content.split(/\r?\n/)
    lines.forEach((line, index) => {
      if (/[ \t]+$/.test(line)) fail(`trailing whitespace on line ${index + 1}`)
    })
    let inFence = false
    let fences = 0
    let h1 = 0
    let previous = 0
    lines.forEach((line) => {
      if (/^\s*```/.test(line)) { inFence = !inFence; fences += 1; return }
      if (inFence) return
      const heading = /^(#{1,6})\s+/.exec(line)
      if (!heading) return
      const level = heading[1].length
      if (level === 1) h1 += 1
      if (previous > 0 && level > previous + 1) fail(`heading level jumps from ${previous} to ${level}`)
      previous = level
    })
    if (fences % 2 !== 0) fail('unbalanced code fences')
    if (h1 !== 1) fail(`expected exactly one H1, found ${h1}`)
  }
  return errors
}

export function checkVersionReferences(root = ROOT) {
  const version = JSON.parse(read(root, 'package.json')).version
  const errors = []
  const expect = (file, pattern, label) => {
    const match = pattern.exec(read(root, file))
    if (!match) return errors.push({ rule: 'version', file, message: `${label} not found` })
    if (match[1] !== version) errors.push({ rule: 'version', file, message: `${label} is ${match[1]}, package.json is ${version}` })
  }
  expect('README.md', /当前为 \*\*(\d+\.\d+\.\d+)\*\*/, 'README current version')
  expect('client.js', /'v(\d+\.\d+\.\d+) · build '/, 'client build label')
  expect('CHANGELOG.md', /^## \[(\d+\.\d+\.\d+)\] - /m, 'CHANGELOG top version')
  expect('docs/compatibility.md', /兼容性说明（v(\d+\.\d+\.\d+)）/, 'compatibility version')
  expect('docs/security.md', /当前正式版本 \*\*(\d+\.\d+\.\d+)\*\*/, 'security version')
  for (const file of ['docs/delivery-notes.md', 'docs/phase-2-plan.md']) {
    expect(file, /当前最新为 v(\d+\.\d+\.\d+)/, 'current-version banner')
  }
  expect('docs/publish-assessment.md', /^> v(\d+\.\d+\.\d+) 发布记录/m, 'latest publish record')
  return errors
}

export function checkDesignEntry(root = ROOT) {
  const errors = []
  const file = 'docs/ui-design-contract.md'
  const content = read(root, file)
  const lines = content.split('\n').length
  if (lines > BUDGETS.designEntryLines) errors.push({ rule: 'design-entry', file, message: `entry is ${lines} lines; budget ${BUDGETS.designEntryLines}` })
  if (!content.includes('github.com/Xumi0920/dsh-plugin-design-system')) errors.push({ rule: 'design-entry', file, message: 'private design baseline URL missing' })
  if (!/\b[0-9a-f]{40}\b/.test(content)) errors.push({ rule: 'design-entry', file, message: 'pinned 40-hex commit missing' })
  if (!content.includes('**1.0.0**')) errors.push({ rule: 'design-entry', file, message: 'baseline version missing' })
  if (!/\]\(docs\/ui-design-contract\.md\)/.test(read(root, 'AGENTS.md'))) errors.push({ rule: 'design-entry', file: 'AGENTS.md', message: 'does not link the design entry' })
  return errors
}

export function checkAgentBudget(root = ROOT) {
  const errors = []
  const budgets = [['AGENTS.md', BUDGETS.agents], ['CONTRIBUTING.md', BUDGETS.contributing]]
  for (const [file, budget] of budgets) {
    const bytes = Buffer.byteLength(read(root, file), 'utf8')
    if (bytes > budget) errors.push({ rule: 'agent-budget', file, message: `${bytes} bytes; budget ${budget}` })
  }
  const agents = read(root, 'AGENTS.md')
  if (/(npm (?:test|run)|node --test)/i.test(agents)) errors.push({ rule: 'agent-budget', file: 'AGENTS.md', message: 'restates a CI command; CI enforces it' })
  return errors
}

export function checkReadmeContract(root = ROOT) {
  const errors = []
  const readme = read(root, 'README.md')
  const fail = (message) => errors.push({ rule: 'readme', file: 'README.md', message })
  for (const heading of ['## 安装与升级', '## 界面预览', '## 核心交互', '## 环境要求与配置', '## 文档导航']) {
    if (!readme.includes(heading)) fail(`missing section ${heading}`)
  }
  for (const badge of ['test.yml/badge.svg', 'img.shields.io/npm/v/', 'license-MIT', 'github/v/release/', 'powered_by-dsh']) {
    if (!readme.includes(badge)) fail(`missing badge ${badge}`)
  }
  if (!readme.includes('plugin_manager install_bundle')) fail('missing install command')
  for (const image of ['docs/screenshots/plan-panel-light.png', 'docs/screenshots/plan-panel-dark.png', 'docs/screenshots/composer-entry.png']) {
    if (!readme.includes(image)) fail(`missing screenshot reference ${image}`)
  }
  return errors
}

export function checkReleaseInvariants(root = ROOT) {
  const errors = []
  const fail = (file, message) => errors.push({ rule: 'release', file, message })
  const config = read(root, 'cordis.patch.yml')
  if (!/enableDebugRoutes:\s*false/.test(config)) fail('cordis.patch.yml', 'debug routes must default to false')
  if (/^\s*debugDir:/m.test(config)) fail('cordis.patch.yml', 'debugDir must not be set in the shipped config')
  if (!/components:\s*managed/.test(config)) fail('cordis.patch.yml', 'components must be managed')
  const pkg = JSON.parse(read(root, 'package.json'))
  if (!pkg.files.includes('docs/ui-design-contract.md')) fail('package.json', 'design entry missing from npm files')
  if (!pkg.scripts || typeof pkg.scripts['check:docs'] !== 'string') fail('package.json', 'check:docs script missing')
  for (const file of ['README.md', 'cordis.patch.yml', 'package.json']) {
    if (/\b[A-Za-z]:\\/.test(read(root, file))) fail(file, 'contains an absolute Windows path')
  }
  return errors
}

export function checkVolatileClaims(root = ROOT) {
  const errors = []
  const readme = read(root, 'README.md')
  if (/\b\d+\s*\/\s*\d+\s*PASS\b/.test(readme)) errors.push({ rule: 'volatile', file: 'README.md', message: 'hard-codes a test count; use the CI badge' })
  if (/\b\d+ files\s*\/\s*\d+ exports\b/.test(readme)) errors.push({ rule: 'volatile', file: 'README.md', message: 'hard-codes package counts; check:package enforces them' })
  if (/tests-\d+/.test(readme)) errors.push({ rule: 'volatile', file: 'README.md', message: 'hard-codes a test count badge' })
  return errors
}

export function checkRepo(root = ROOT) {
  const files = markdownFiles(root).map((path) => ({ path, content: read(root, path) }))
  const errors = []
  errors.push(...checkMarkdownStructure(files))
  errors.push(...checkVersionReferences(root))
  errors.push(...checkDesignEntry(root))
  errors.push(...checkAgentBudget(root))
  errors.push(...checkReadmeContract(root))
  errors.push(...checkReleaseInvariants(root))
  errors.push(...checkVolatileClaims(root))
  for (const { path, content } of files) {
    for (const target of missingLocalLinks(root, path, content)) errors.push({ rule: 'links', file: path, message: `missing local link ${target}` })
    for (const url of historicalTagLinks(content)) errors.push({ rule: 'links', file: path, message: `historical tag URL ${url}` })
  }
  return { ok: errors.length === 0, version: JSON.parse(read(root, 'package.json')).version, files: files.length, errors }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const result = checkRepo()
  console.log(JSON.stringify(result, null, 2))
  if (!result.ok) process.exitCode = 1
}
