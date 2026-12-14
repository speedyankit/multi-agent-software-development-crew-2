export const roles = [
  {
    name: 'Product Manager',
    action: 'Defining requirements',
    description: 'Turns the brief into user stories, acceptance criteria, and a clear scope.',
    output: 'docs/requirements.md',
  },
  {
    name: 'Architect',
    action: 'Designing the architecture',
    description: 'Plans the file structure, data flow, interfaces, and technical decisions.',
    output: 'docs/architecture.md',
  },
  {
    name: 'Developer',
    action: 'Writing the implementation',
    description: 'Builds a runnable project and documents setup and usage.',
    output: 'Source code and README.md',
  },
  {
    name: 'QA Engineer',
    action: 'Creating tests',
    description:
      'Writes tests for core behavior and edge cases with instructions for running them.',
    output: 'Test files and docs/testing.md',
  },
  {
    name: 'Reviewer',
    action: 'Reviewing the project',
    description:
      'Checks the implementation against the brief, reviews tests, and flags remaining risks.',
    output: 'docs/review.md',
  },
]
export const stacks = ['HTML, CSS & JS', 'React', 'Node.js CLI', 'Auto-select'] as const
export type Stack = (typeof stacks)[number]
export type Mode = 'local' | 'ai'
export interface Brief {
  brief: string
  stack: Stack
  mode: Mode
  instructions: string[]
}
export type Files = Record<string, string>
export type RunEvent =
  | { type: 'start'; index: number }
  | { type: 'result'; index: number; summary: string; files: Files }
  | { type: 'error'; message: string }
  | { type: 'done'; checks: string[] }
export interface Config {
  configured: boolean
  model: string
  custom: boolean
}
