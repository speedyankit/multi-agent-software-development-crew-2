import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { roles, type Brief, type Files, type RunEvent } from '../src/shared.ts'
import { run, requestSchema, safePath, checks } from '../server/crew.ts'

const base: Brief = {
  brief: 'Create a task list',
  stack: 'Auto-select',
  mode: 'local',
  instructions: roles.map((role) => role.name + ' preference'),
}
async function collect(input: Brief) {
  const events: RunEvent[] = []
  const files: Files = {}
  await run(
    input,
    (e) => {
      events.push(e)
      if (e.type === 'result') Object.assign(files, e.files)
    },
    new AbortController().signal,
    0,
  )
  return { events, files }
}

test('strict brief and file validation', () => {
  for (const path of [
    '/abs',
    'C:/foo',
    '../escape',
    'dir/../a',
    'foo\\x',
    'a//b',
    'a/./b',
    '.git/config',
    '.env',
    '__proto__',
    'COM2.txt',
    'dir/a.',
  ])
    assert.equal(safePath(path), false, path)
  for (const path of ['docs/architecture.md', 'README.md', 'src/App.jsx', '.env.example'])
    assert.ok(safePath(path))
  for (const brief of ['   ', 'a'.repeat(4001)])
    assert.ok(!requestSchema.safeParse({ ...base, brief }).success)
  assert.ok(!requestSchema.safeParse({ ...base, instructions: [] }).success)
  assert.deepEqual(
    checks({ 'broken.ts': 'const i =', 'valid.jsx': 'const a = <h1/>', 'app.json': '{' }),
    ['Syntax error in broken.ts', 'Syntax error in app.json'],
  )
})

for (const brief of ['tasks', 'expenses', 'notes', 'generic'])
  for (const stack of ['React', 'HTML, CSS & JS', 'Node.js CLI'] as const) {
    test(brief + ' / ' + stack + ' generates complete files and passing tests', async () => {
      const { events, files } = await collect({ ...base, brief, stack })
      assert.deepEqual(events.at(-1), { type: 'done', checks: [] })
      assert.equal(events.filter((e) => e.type === 'result').length, 5)
      assert.ok(files['docs/review.md'])
      assert.ok(files[stack === 'React' ? 'app.jsx' : 'app.js'])
      if (stack !== 'Node.js CLI') assert.ok(files['index.html'])
      // Only run the known local templates, never model output.
      const cwd = mkdtempSync(join(tmpdir(), 'crewforge-'))
      try {
        for (const [path, code] of Object.entries(files))
          if (!path.includes('/')) writeFileSync(join(cwd, path), code)
        const node = (...args: string[]) =>
          execFileSync(process.execPath, args, {
            cwd,
            encoding: 'utf8',
            env: { ...process.env, NODE_TEST_CONTEXT: undefined },
          })
        assert.match(node('--test', '--test-reporter=tap', 'model.test.js'), /# pass 3/)
        if (stack === 'Node.js CLI') {
          assert.match(node('app.js', 'add', 'Demo', '1.25'), /Demo/)
          assert.match(node('app.js', 'list', 'De'), /Demo/)
          assert.doesNotMatch(node('app.js', 'delete', '1'), /Demo/)
        }
      } finally {
        rmSync(cwd, { recursive: true, force: true })
      }
    })
  }

test('cancel prevents further agent work', async () => {
  const abort = new AbortController()
  const events: RunEvent[] = []
  await run(
    base,
    (e) => {
      events.push(e)
      abort.abort()
    },
    abort.signal,
    0,
  )
  assert.deepEqual(events, [{ type: 'start', index: 0 }])
})

const proposals: Files[] = [
  { 'docs/requirements.md': 'First' },
  { 'docs/architecture.md': 'Second' },
  { 'README.md': 'Setup', 'app.js': 'const oldValue = 1' },
  { 'docs/testing.md': 'Tests', 'test.js': 'void 0' },
  { 'docs/review.md': 'Fixed', 'app.js': 'const newValue = 2' },
]
function reply(files: Files) {
  const content = JSON.stringify({
    summary: 'Ready',
    files: Object.entries(files).map(([path, content]) => ({ path, content })),
  })
  return Response.json({ choices: [{ message: { content } }] })
}
const ai = { ...base, mode: 'ai' as const, key: 'test-key' }
test('all AI agents receive the preceding files and role preferences, including review fixes', async (t) => {
  let index = 0
  let prior = {}
  t.mock.method(globalThis, 'fetch', async (_url: string, options: RequestInit) => {
    const { messages } = JSON.parse(String(options.body))
    assert.match(messages[0].content, new RegExp(roles[index].name))
    const data = JSON.parse(messages[1].content)
    assert.deepEqual(data.files, prior)
    assert.equal(data.preferences, base.instructions[index])
    assert.equal(data.brief, base.brief)
    prior = { ...prior, ...proposals[index] }
    return reply(proposals[index++])
  })
  const { events, files } = await collect(ai)
  assert.equal(index, 5)
  assert.deepEqual(events.at(-1), { type: 'done', checks: [] })
  assert.equal(files['app.js'], 'const newValue = 2')
  assert.ok(!JSON.stringify(events).includes(ai.key))
})

test('unsafe model output retries once, then fails without including the unsafe file', async (t) => {
  const mocked = t.mock.method(globalThis, 'fetch', async () => reply({ '../oops': 'invalid' }))
  const { events, files } = await collect(ai)
  assert.deepEqual(files, {})
  assert.equal(events.at(-1)?.type, 'error')
  assert.equal(mocked.mock.callCount(), 2)
})
test('provider error does not echo credentials', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('provider says ' + ai.key, { status: 401 }),
  )
  const { events } = await collect(ai)
  assert.equal(events.at(-1)?.type, 'error')
  assert.ok(!JSON.stringify(events).includes(ai.key))
})
