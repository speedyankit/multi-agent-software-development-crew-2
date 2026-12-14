import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  Bot,
  ChevronDown,
  CircleStop,
  Cpu,
  FilePenLine,
  History,
  Layers,
  LayoutDashboard,
  Play,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  UsersRound,
} from 'lucide-react'
import '@fontsource-variable/inter/index.css'
import '@fontsource-variable/manrope/index.css'
import './style.css'
import { roles, stacks, type Stack, type Config, type Mode } from './shared'
import { execute, read, save, emptyInstructions, start, type Project } from './client'
import { ActivityPanel, avatar, FileView, Modal, Pipeline } from './components'

const examples = [
  [
    'Task manager',
    'Build a task manager where I can add tasks, mark them as complete, search by name, delete tasks, and track my progress. Keep data between sessions.',
  ],
  [
    'Expense tracker',
    'Build a personal expense tracker. Let me record a description and amount in USD, see total spending, search expenses, and delete entries. Save my data locally.',
  ],
  [
    'Notes app',
    'Create a simple notes app that stores my notes locally. Include quick text search, a total note count, and the option to remove old notes.',
  ],
]
function Examples({ select }: { select: (brief: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div
      className="examples"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <button className="subtle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Sparkles />
        Use example
        <ChevronDown />
      </button>
      {open && (
        <div className="menu">
          {examples.map(([label, text]) => (
            <button
              key={label}
              onClick={() => {
                select(text)
                setOpen(false)
              }}
            >
              {label}
              <ArrowRight />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

type Panel = 'history' | 'settings' | 'agents' | 'files' | 'activity' | 'new' | null
function App() {
  const [brief, setBrief] = useState('')
  const [stack, setStack] = useState<Stack>('Auto-select')
  const [mode, setMode] = useState<Mode>('local')
  const [config, setConfig] = useState<Config>()
  const [online, setOnline] = useState<boolean>()
  const [initials, setInitials] = useState(() => read('initials', 'CF'))
  const [profile, setProfile] = useState(initials)
  const [key, setKey] = useState('')
  const [draftKey, setDraftKey] = useState('')
  const [panel, setPanel] = useState<Panel>(null)
  const [agent, setAgent] = useState(0)
  const [instructions, setInstructions] = useState(() => read('roles', emptyInstructions))
  const [draftRoles, setDraftRoles] = useState(instructions)
  const [project, setProject] = useState<Project | null>(null)
  const [history, setHistory] = useState(() => read<Project[]>('history', []))
  const [notice, setNotice] = useState('')
  const [old, setOld] = useState(false)
  const controller = useRef<AbortController | null>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const busy = project?.status === 'Running'
  const connected = !!(config?.configured || key)
  useEffect(() => {
    async function ping() {
      try {
        const result: Config = await (
          await fetch('/api/config', { signal: AbortSignal.timeout(6000) })
        ).json()
        setOnline(true)
        setConfig(result)
      } catch {
        setOnline(false)
      }
    }
    void ping()
    const timer = setInterval(ping, 30000)
    const unload = (e: BeforeUnloadEvent) => {
      if (controller.current) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('beforeunload', unload)
    return () => {
      clearInterval(timer)
      window.removeEventListener('beforeunload', unload)
    }
  }, [])
  useEffect(() => {
    if (config?.configured) setMode('ai')
  }, [config?.configured])
  function settings() {
    setProfile(initials)
    setDraftKey(key)
    setPanel('settings')
  }
  function edit(index: number) {
    setAgent(index)
    setDraftRoles(instructions)
    setPanel('agents')
  }
  function clear() {
    setBrief('')
    setProject(null)
    setOld(false)
    setStack('Auto-select')
    setPanel(null)
    requestAnimationFrame(() => textarea.current?.focus())
  }
  function storeHistory(items: Project[]) {
    setHistory(items)
    if (!save('history', items))
      setNotice('Browser storage is full or disabled. Download your project before leaving.')
  }
  async function run() {
    if (busy) return
    if (!brief.trim()) {
      textarea.current?.focus()
      setNotice('Enter a project brief to get started.')
      return
    }
    if (mode === 'ai' && !connected) {
      settings()
      return
    }
    const input = start({ brief: brief.trim(), stack, mode, instructions })
    const control = new AbortController()
    controller.current = control
    setNotice('')
    setProject(input)
    setOld(false)
    if (window.innerWidth <= 780)
      document.querySelector('.activity')?.scrollIntoView({ block: 'nearest' })
    const result = await execute(input, key, control.signal, setProject)
    controller.current = null
    storeHistory([result, ...history].slice(0, 12))
  }
  const close = () => {
    setPanel(null)
    setDraftKey('')
  }
  const hasDraft = brief.trim() && brief.trim() !== project?.brief
  const choose = (b: string) => {
    setBrief(b)
    setNotice('')
    textarea.current?.focus()
  }
  const viewer = panel === 'activity'
  return (
    <>
      <header>
        <div className="wrap bar">
          <a
            href="#workspace"
            className="brand"
            onClick={(e) => {
              e.preventDefault()
              close()
              window.scrollTo({ top: 0 })
            }}
          >
            <img src="/logo.svg" alt="" />
            CrewForge
          </a>
          <nav>
            <button
              className={panel !== 'history' && panel !== 'agents' ? 'active' : ''}
              onClick={() => {
                close()
                textarea.current?.focus()
              }}
            >
              <LayoutDashboard />
              Workspace
            </button>
            <button
              className={panel === 'history' ? 'active' : ''}
              onClick={() => setPanel('history')}
            >
              <History />
              Run history
            </button>
            <button className={panel === 'agents' ? 'active' : ''} onClick={() => edit(0)}>
              <UsersRound />
              Agents
            </button>
          </nav>
          <div className="user">
            <span className={'status ' + (online ? 'online' : '')} title="Crew server connection">
              <i />
              {online === undefined ? 'Connecting' : online ? 'System online' : 'Offline'}
            </span>
            <button className="icon" onClick={settings} title="Settings" aria-label="Settings">
              <Settings />
            </button>
            <button
              className="avatar"
              title="Workspace preferences"
              aria-label="Workspace preferences"
              onClick={settings}
            >
              {initials}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap" id="workspace">
        <div className="between intro">
          <div>
            <h1>Development workspace</h1>
            <p>Turn your project brief into working software with a team of AI agents.</p>
          </div>
          <button
            className="outline new"
            disabled={busy}
            onClick={() => (hasDraft ? setPanel('new') : clear())}
          >
            <Plus />
            New project
          </button>
        </div>
        {notice && (
          <button className="notice" onClick={() => setNotice('')}>
            {notice} ×
          </button>
        )}
        <Pipeline project={project} edit={edit} />
        <div className="panels">
          <section className="card brief">
            <div className="between">
              <h2>
                <FilePenLine />
                Project brief
              </h2>
              {!busy && <Examples select={choose} />}
            </div>
            <div className="area">
              <textarea
                aria-label="Project brief"
                ref={textarea}
                placeholder="Describe what you want to build, the features you need, and any specific requirements..."
                value={brief}
                maxLength={4000}
                disabled={busy}
                onChange={(e) => {
                  setBrief(e.target.value)
                  setNotice('')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void run()
                }}
              />
              <span>{brief.length.toLocaleString('en-US')} / 4,000</span>
            </div>
            <div className="options">
              <label>
                Tech stack
                <div>
                  <Layers />
                  <select
                    disabled={busy}
                    value={stack}
                    onChange={(e) => setStack(e.target.value as Stack)}
                  >
                    {[...stacks].reverse().map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <ChevronDown />
                </div>
              </label>
              <label>
                Model
                <div>
                  <Cpu />
                  <select
                    disabled={busy}
                    value={mode}
                    onChange={(e) => {
                      if (e.target.value === 'ai' && !connected) settings()
                      else setMode(e.target.value as Mode)
                    }}
                  >
                    <option value="local">Local starter</option>
                    <option value="ai">
                      {connected ? config?.model || 'OpenAI' : 'Connect AI model…'}
                    </option>
                  </select>
                  <ChevronDown />
                </div>
              </label>
            </div>
            {busy ? (
              <button className="stop" onClick={() => controller.current?.abort()}>
                <CircleStop />
                Stop run
              </button>
            ) : (
              <button
                className="primary run"
                onClick={run}
                title={
                  mode === 'local'
                    ? 'Generate a template for tasks, expenses, notes or a generic list'
                    : 'Run all five agents'
                }
              >
                <Play fill="currentColor" />
                {mode === 'ai' && !connected ? 'Connect AI model' : 'Run crew'}
              </button>
            )}
          </section>
          <ActivityPanel
            project={project}
            expand={() => setPanel('activity')}
            files={() => setPanel('files')}
          />
        </div>
        <p className="footnote">
          {old
            ? 'Viewing a saved run. New runs use your current agent settings.'
            : mode === 'local'
              ? 'Local starter uses templates for tasks, expenses, notes, or a generic list.'
              : 'AI runs send your brief and agent instructions to the configured model.'}
          {mode === 'local' && !old && (
            <button disabled={busy} onClick={() => (connected ? setMode('ai') : settings())}>
              {connected ? 'Switch to AI' : 'Connect an AI model'}
              <ArrowRight />
            </button>
          )}
        </p>
      </main>
      {panel === 'settings' && (
        <Modal title="Workspace settings" close={close}>
          <div className="setting">
            <label>
              Workspace initials
              <input
                maxLength={2}
                value={profile}
                onChange={(e) => setProfile(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder="CF"
              />
            </label>
            <h3>
              <Bot />
              AI model
            </h3>
            <p>
              {config?.configured
                ? 'A server model is connected.'
                : 'For custom projects, connect an OpenAI API key.'}{' '}
              Each run makes at least five model requests and may incur charges. Briefs, agent
              preferences, and project files are sent to the provider.
            </p>
            {!config?.custom ? (
              <label>
                OpenAI API key
                <input
                  type="password"
                  placeholder="sk-…"
                  autoComplete="off"
                  value={draftKey}
                  onChange={(e) => setDraftKey(e.target.value)}
                />
              </label>
            ) : (
              !config.configured && <p>Set the custom provider key on the server.</p>
            )}
            <p>
              {config?.model} ·{' '}
              {config?.custom
                ? 'Server-managed provider'
                : 'Your personal key stays in memory for this tab and is sent through the crew server to OpenAI.'}
            </p>
            <h3>Local starter</h3>
            <p>
              Generate a template without a key. Choose tasks, expenses, or notes in the brief.
              Other requests generate a generic list. Custom agent instructions apply to AI runs
              only.
            </p>
          </div>
          <div className="end">
            <button className="outline" onClick={close}>
              Cancel
            </button>
            <button
              disabled={busy}
              className="primary"
              onClick={() => {
                setInitials(profile || 'CF')
                save('initials', profile || 'CF')
                if (draftKey.trim() !== key)
                  setMode(draftKey.trim() || config?.configured ? 'ai' : 'local')
                setKey(draftKey.trim())
                close()
              }}
            >
              Save settings
            </button>
          </div>
        </Modal>
      )}
      {panel === 'agents' && (
        <Modal title="Configure crew" close={close}>
          <div className="agent-tabs">
            {roles.map(({ name }, i) => (
              <button
                key={name}
                className={agent === i ? 'selected' : ''}
                onClick={() => setAgent(i)}
              >
                {avatar(i)}
                {name}
              </button>
            ))}
          </div>
          <div className="setting">
            <h3>{roles[agent].name}</h3>
            <p>{roles[agent].description}</p>
            <p>
              <b>Delivers</b> · {roles[agent].output}
            </p>
            <label>
              Additional instructions
              <textarea
                value={draftRoles[agent]}
                readOnly={busy}
                maxLength={1000}
                onChange={(e) =>
                  setDraftRoles(draftRoles.map((r, i) => (agent === i ? e.target.value : r)))
                }
                placeholder="Add preferences for this agent…"
              />
            </label>
            <p>Saved in this browser for future AI runs. Local starters use fixed templates.</p>
          </div>
          <div className="end">
            <button className="outline" onClick={close}>
              Cancel
            </button>
            <button
              className="primary"
              disabled={busy}
              onClick={() => {
                setInstructions(draftRoles)
                if (!save('roles', draftRoles))
                  setNotice('Instructions saved for this session only.')
                close()
              }}
            >
              Save crew
            </button>
          </div>
        </Modal>
      )}
      {panel === 'history' && (
        <Modal title="Run history" close={close}>
          <p className="muted">
            The latest 12 runs are kept in this browser.{' '}
            {busy && 'Wait for the active run to finish to open a saved run.'}
          </p>
          {!history.length && (
            <div className="empty">
              <History />
              No runs yet
            </div>
          )}
          {history.map((h) => (
            <div className="record" key={h.id}>
              <button
                disabled={busy}
                onClick={() => {
                  setProject(h)
                  setStack(h.stack)
                  setBrief(h.brief)
                  setMode(h.mode)
                  setOld(true)
                  close()
                }}
              >
                <strong>{h.brief}</strong>
                <span>
                  {new Date(h.time).toLocaleString()} · {h.mode === 'local' ? 'Local' : 'AI'} ·{' '}
                  {h.status}
                </span>
              </button>
              <button
                aria-label="Remove from history"
                className="icon"
                disabled={busy}
                onClick={() => storeHistory(history.filter((p) => p.id !== h.id))}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </Modal>
      )}
      {panel === 'files' && project && (
        <Modal title="Project files" wide close={close}>
          <FileView project={project} />
        </Modal>
      )}
      {viewer && (
        <Modal title="Run details" wide close={close}>
          <ActivityPanel project={project} expand={close} files={() => setPanel('files')} />
        </Modal>
      )}
      {panel === 'new' && (
        <Modal title="Start a new project?" close={close}>
          <p className="muted">This will clear the current brief.</p>
          <div className="end">
            <button className="outline" onClick={close}>
              Cancel
            </button>
            <button className="primary" onClick={clear}>
              New project
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
