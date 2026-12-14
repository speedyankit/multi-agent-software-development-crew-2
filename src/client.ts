import { zipSync, strToU8 } from 'fflate'
import { roles, type Brief, type Files, type RunEvent } from './shared'

export interface Project extends Brief {
  id: string
  time: number
  stage: number
  summaries: string[]
  files: Files
  status: 'Running' | 'Completed' | 'Stopped' | 'Failed' | 'Needs review'
  error?: string
  checks: string[]
}
export function start(input: Brief): Project {
  return {
    ...input,
    id: crypto.randomUUID(),
    time: Date.now(),
    stage: 0,
    summaries: [],
    files: {},
    status: 'Running',
    checks: [],
  }
}
export async function execute(
  project: Project,
  key: string,
  signal: AbortSignal,
  update: (value: Project) => void,
) {
  const { brief, stack, mode, instructions } = project
  try {
    const response = await fetch('/api/run', {
      method: 'POST',
      body: JSON.stringify({
        brief,
        stack,
        mode,
        instructions,
        key: mode === 'ai' ? key : undefined,
      }),
      headers: { 'Content-Type': 'application/json' },
      signal,
    })
    if (response.status === 429) throw new Error('The crew is busy. Try again shortly.')
    if (!response.ok || !response.body)
      throw new Error('Unable to start the run. Check your connection and brief.')
    const stream = response.body.pipeThrough(new TextDecoderStream()).getReader()
    let buffer = ''
    while (true) {
      const { value, done } = await stream.read()
      if (done) break
      buffer += value
      const lines = buffer.split('\n')
      buffer = lines.pop()!
      for (const line of lines) {
        const event: RunEvent = JSON.parse(line)
        switch (event.type) {
          case 'start':
            project = { ...project, stage: event.index }
            break
          case 'result':
            project = {
              ...project,
              summaries: [...project.summaries, event.summary],
              files: { ...project.files, ...event.files },
            }
            break
          case 'error':
            throw new Error(event.message)
          case 'done':
            project = {
              ...project,
              checks: event.checks,
              status: event.checks.length ? 'Needs review' : 'Completed',
            }
        }
        update(project)
      }
    }
    if (project.status === 'Running')
      throw new Error('Connection interrupted. Try running the crew again.')
  } catch (e) {
    project = {
      ...project,
      status: signal.aborted ? 'Stopped' : 'Failed',
      error: signal.aborted
        ? undefined
        : e instanceof Error
          ? e.message
          : 'Could not complete the run.',
    }
    update(project)
  }
  return project
}

export const emptyInstructions = roles.map(() => '')
export function read<T>(key: string, initial: T): T {
  try {
    return JSON.parse(localStorage.getItem('crewforge:' + key) ?? 'null') ?? initial
  } catch {
    return initial
  }
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem('crewforge:' + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export function download(project: Project) {
  const files = Object.fromEntries(
    Object.entries(project.files).map(([path, content]) => [path, strToU8(content)]),
  )
  const href = URL.createObjectURL(
    new Blob([new Uint8Array(zipSync(files))], { type: 'application/zip' }),
  )
  const a = document.createElement('a')
  a.download = 'crewforge-' + project.id.slice(0, 8) + '.zip'
  a.href = href
  a.click()
  setTimeout(() => URL.revokeObjectURL(href), 5000)
}
