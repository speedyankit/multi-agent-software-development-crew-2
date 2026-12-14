import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Activity,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  CodeXml,
  Copy,
  Download,
  FileCode2,
  FolderOpen,
  Layers3,
  LoaderCircle,
  Maximize2,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  Workflow,
  X,
  TriangleAlert,
} from 'lucide-react'
import { roles } from './shared'
import { download, type Project } from './client'

export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      className={wide ? 'wide' : ''}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-in">
        <div className="between">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export const avatar = (i: number) => <img src={'/agent-' + i + '.webp'} alt="" />
const icons = [ClipboardList, Layers3, CodeXml, ScanSearch, ShieldCheck]
export function Pipeline({
  project,
  edit,
}: {
  project: Project | null
  edit: (index: number) => void
}) {
  return (
    <section className="pipeline card">
      <div className="between">
        <h2>
          <Workflow />
          Agent pipeline <small className="count">5 agents</small>
        </h2>
        <button className="subtle configure" onClick={() => edit(0)}>
          <SlidersHorizontal />
          Configure crew
        </button>
      </div>
      <div className="pipeline-grid">
        {roles.map(({ name }, i) => {
          const Icon = icons[i]
          const state = !project
            ? 'Idle'
            : project.summaries[i]
              ? 'Done'
              : project.stage === i
                ? project.status === 'Running'
                  ? 'Working'
                  : project.status
                : 'Waiting'
          return (
            <div className={'role role' + i} key={name}>
              {i > 0 && (
                <div className="connector">
                  <ChevronRight />
                </div>
              )}
              <button
                onClick={() => edit(i)}
                aria-label={'View ' + name}
                className={state === 'Working' ? 'working' : ''}
              >
                <div className="bot">
                  {avatar(i)}
                  <span>
                    <Icon />
                  </span>
                </div>
                <b>{name}</b>
                <span className={'status ' + state}>
                  {state === 'Done' ? (
                    <Check />
                  ) : state === 'Working' ? (
                    <LoaderCircle className="spin" />
                  ) : (
                    <i />
                  )}
                  {state}
                </span>
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Ready() {
  return (
    <div className="ready">
      <svg viewBox="0 0 182 102" aria-hidden="true" fill="none">
        <defs>
          <linearGradient id="shell" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#f3efff" />
            <stop offset="1" stopColor="#c2b2ff" />
          </linearGradient>
        </defs>
        <g stroke="#e1dafb" strokeWidth="1.2" strokeDasharray="3 4">
          <path d="M8 32H30L49 49H137L152 35H178M14 69H37L58 53H123L147 72H169" />
        </g>
        <g fill="#c8b7ff">
          <circle cx="11" cy="32" r="2" />
          <circle cx="171" cy="35" r="2" />
          <circle cx="26" cy="69" r="2" />
          <circle cx="161" cy="72" r="2" />
        </g>
        <g strokeWidth="1.3">
          <rect
            x="62"
            y="25"
            width="72"
            height="55"
            rx="10"
            transform="rotate(9 98 52)"
            fill="#f2efff"
            stroke="#ddd3ff"
          />
          <rect
            x="53"
            y="25"
            width="74"
            height="55"
            rx="10"
            transform="rotate(-7 90 52)"
            fill="#f9f7ff"
            stroke="#b69dfb"
          />
          <rect
            x="51"
            y="24"
            width="74"
            height="53"
            rx="10"
            transform="rotate(-7 88 50)"
            fill="url(#shell)"
            stroke="#c1b0ff"
          />
        </g>
        <path
          d="m73 43 10 8-8 10m15-2 13-1"
          stroke="#8966ed"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="m43 14 2 6 6 2-6 2-2 6-2-6-6-2 6-2zm99 50 2.5 7 7 2.5-7 2.5-2.5 7-2.5-7-7-2.5 7-2.5z"
          fill="#b49bff"
        />
        <path d="m128 9 1.5 4.5L134 15l-4.5 1.5L128 21l-1.5-4.5L122 15l4.5-1.5z" fill="#d3c6ff" />
      </svg>
      <h3>Ready to run</h3>
      <p>Start a crew run to see live agent activity here.</p>
    </div>
  )
}

export function Log({ project }: { project: Project }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const log = ref.current!
    log.scrollTop = log.scrollHeight
  }, [project])
  return (
    <div ref={ref} className="log" role="log" aria-label="Agent updates">
      {project.mode === 'local' && (
        <div className="note">Local starter · Template generation only</div>
      )}
      {roles.slice(0, project.stage + 1).map((role, i) => (
        <div key={role.name} className="entry">
          {avatar(i)}
          <div>
            <strong>{role.name}</strong>
            <p>
              {project.summaries[i] ||
                (project.status === 'Running' ? role.action + '…' : project.status)}
            </p>
          </div>
          {project.summaries[i] ? (
            <CheckCircle2 className="ok" />
          ) : project.status === 'Running' ? (
            <LoaderCircle className="spin" />
          ) : null}
        </div>
      ))}
      {project.error && <p className="error">{project.error}</p>}
      {project.checks.map((c) => (
        <p className="error" key={c}>
          {c}
        </p>
      ))}
      {project.status === 'Completed' && (
        <p className="note">Files ready. Review the code and run the included tests before use.</p>
      )}
    </div>
  )
}

export function ActivityPanel({
  project,
  expand,
  files,
}: {
  project: Project | null
  expand: () => void
  files: () => void
}) {
  const count = Object.keys(project?.files ?? {}).length
  return (
    <section className="card activity">
      <div className="between">
        <h2>
          <Activity />
          Run activity
        </h2>
        <div className="actions">
          {project && (
            <span className={'status ' + project.status}>
              <i />
              {project.status}
            </span>
          )}
          <button
            className="icon"
            aria-label="Expand run activity"
            title="Expand run activity"
            onClick={expand}
          >
            <Maximize2 />
          </button>
        </div>
      </div>
      {project ? <Log project={project} /> : <Ready />}
      {project && count > 0 && (
        <div className="output-actions">
          <button className="outline" onClick={files}>
            <FolderOpen />
            View files ({count})
          </button>
          <button className="primary" onClick={() => download(project)}>
            <Download />
            Download ZIP
          </button>
        </div>
      )}
    </section>
  )
}

export function FileView({ project }: { project: Project }) {
  const paths = Object.keys(project.files)
  const [path, setPath] = useState(paths.find((p) => p === 'README.md') || paths[0])
  const [copy, setCopy] = useState('Copy')
  return (
    <>
      <div className="between file-info">
        <span>
          {paths.length} files · {project.status}
        </span>
        <button className="primary" onClick={() => download(project)}>
          <Download />
          Download ZIP
        </button>
      </div>
      <div className="viewer">
        <div>
          {paths.map((p) => (
            <button
              className={p === path ? 'selected' : ''}
              key={p}
              onClick={() => {
                setPath(p)
                setCopy('Copy')
              }}
            >
              <FileCode2 />
              {p}
            </button>
          ))}
        </div>
        <section>
          <div className="between">
            <strong>{path}</strong>
            <button
              className="subtle"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(project.files[path])
                  setCopy('Copied')
                } catch {
                  setCopy('Copy failed')
                }
              }}
            >
              <Copy />
              {copy}
            </button>
          </div>
          <pre>{project.files[path]}</pre>
        </section>
      </div>
      <p className="muted warning">
        <TriangleAlert />
        Generated code is untrusted. Review it before installing dependencies or running tests.
      </p>
    </>
  )
}
