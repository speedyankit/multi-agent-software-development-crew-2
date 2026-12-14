import type { Brief, Files, Stack } from '../src/shared.ts'

export function plan({ brief, stack }: Brief) {
  const kind = /expense|budget|spending|transaction/i.test(brief)
    ? 'expense'
    : /note|journal|memo/i.test(brief)
      ? 'note'
      : /task|todo|to-do|checklist/i.test(brief)
        ? 'task'
        : 'item'
  const name = {
    expense: 'Expense tracker',
    task: 'Task list',
    note: 'Notebook',
    item: 'Project list',
  }[kind]
  const target: Stack =
    stack !== 'Auto-select'
      ? stack
      : /\bcli\b|command.line/i.test(brief)
        ? 'Node.js CLI'
        : /\breact\b/i.test(brief)
          ? 'React'
          : 'HTML, CSS & JS'
  const feature =
    kind === 'expense'
      ? 'Record amounts in USD and show the running total.'
      : kind === 'note'
        ? 'Keep note text searchable.'
        : 'Toggle completion on each entry.'
  const cli = target === 'Node.js CLI'
  const react = target === 'React'
  return { name, kind, target, feature, cli, react }
}

type Plan = ReturnType<typeof plan>
const model = (p: Plan) => `export const kind = "${p.kind}";
export const title = "${p.name}";

export function entry(text, amount) {
  if (!text?.trim()) throw new Error("Enter a description.");
  const cents = Math.round(Number(amount) * 100);
  if (kind === "expense" && (!Number.isSafeInteger(cents) || cents <= 0)) {
    throw new Error("Enter a positive amount.");
  }
  return { text: text.trim(), done: false, cents: kind === "expense" ? cents : 0 };
}

export function select(items, query = "") {
  return items.filter(item => item.text.toLowerCase().includes(query.toLowerCase()));
}

export function label(item) {
  if (kind === "expense") return item.text + " · $" + (item.cents / 100).toFixed(2);
  if (kind === "note") return item.text;
  return (item.done ? "✓ " : "○ ") + item.text;
}

export function summary(items) {
  if (kind === "expense") return "Total $" + (items.reduce((sum, row) => sum + row.cents, 0) / 100).toFixed(2);
  if (kind === "note") return items.length + (items.length === 1 ? " note" : " notes");
  return items.filter(row => row.done).length + " of " + items.length + " completed";
}
`

const cli = `import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { title, kind, entry, select, label, summary } from "./model.js";

const path = "./entries.json";
const rows = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : [];
const [action = "list", arg, amount] = process.argv.slice(2);
const toggle = kind === "task" || kind === "item";
try {
  if (action === "add") rows.push(entry(arg, amount));
  else if (action === "delete" || (toggle && action === "toggle")) {
    const index = Number(arg) - 1;
    if (!Number.isInteger(index) || !rows[index]) throw new Error("Invalid row number.");
    if (action === "delete") rows.splice(index, 1);
    else rows[index].done = !rows[index].done;
  } else if (action !== "list") throw new Error("Unknown command.");
  if (action !== "list") writeFileSync(path, JSON.stringify(rows, null, 2));
  console.log(title, "·", summary(rows));
  for (const row of select(rows, action === "list" ? arg : "")) {
    console.log(rows.indexOf(row) + 1, label(row));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
`

const css = `* { box-sizing: border-box }
body { margin: 0; color: #20233b; background: #f5f6fc; font: 16px/1.5 system-ui }
main { margin: 6vh auto; max-width: 680px; padding: 28px; border-radius: 20px; background: white; box-shadow: 0 5px 24px #30355c0d }
h1 { margin: 0; letter-spacing: -.04em }
strong { color: #6249e6 }
form, li { display: flex; flex-wrap: wrap; gap: 10px; margin: 18px 0; align-items: center }
span { flex: 1; min-width: 120px; overflow-wrap: anywhere }
button, input { padding: 12px; border-radius: 9px; border: 1px solid #dedfec; font: inherit; background: white }
input { width: 100%; min-width: 110px; flex: 1 }
button { cursor: pointer; color: #5c47da }
button:hover { background: #f3f3ff }
form button { color: white; background: #6249e6 }
form button:hover { background: #4331af }
ul { padding: 0 }
li { border-bottom: 1px solid #eeeff9; padding-bottom: 15px }`

function web(p: Plan): Files {
  const { kind, name, react } = p
  const toggle = kind === 'task' || kind === 'item'
  const inputs = `<input name="text" placeholder="New ${kind}" aria-label="New ${kind}" required />${kind === 'expense' ? '<input type="number" name="amount" min="0.01" step="0.01" placeholder="Amount ($)" aria-label="Amount" required />' : ''}<button>Add</button>`
  const header = `import {title, entry, select, label, summary} from "./model.js";
const key = "starter-" + title;
const initial = JSON.parse(localStorage.getItem(key) || "[]");
`
  const app = react
    ? `import React, { useState } from "react";
import { createRoot } from "react-dom/client";
${header}
function App() {
  const [rows, setRows] = useState(initial);
  const [query, setQuery] = useState("");
  function save(next) {
    localStorage.setItem(key, JSON.stringify(next));
    setRows(next);
  }
  function add(event) {
    event.preventDefault();
    const fields = new FormData(event.target);
    try {
      save([...rows, entry(fields.get("text"), fields.get("amount"))]);
      event.target.reset();
      setQuery("");
    } catch(error) { alert(error.message); }
  }
  return <>
    <h1>{title}</h1>
    <strong>{summary(rows)}</strong>
    <form onSubmit={add}>${inputs}</form>
    <input placeholder="Search" aria-label="Search" value={query} onChange={event => setQuery(event.target.value)} />
    <ul>{select(rows, query).map(row => <li key={rows.indexOf(row)}>
      <span>{label(row)}</span>
      ${toggle ? '<button onClick={() => save(rows.map(r => r === row ? {...r, done: !r.done} : r))}>{row.done ? "Undo" : "Complete"}</button>' : ''}
      <button onClick={() => save(rows.filter(r => r !== row))}>Delete</button>
    </li>)}</ul>
  </>;
}
createRoot(document.querySelector("main")).render(<App />);
`
    : `${header}
let rows = initial;
const search = document.querySelector("#search");
const list = document.querySelector("ul");
function save() {
  localStorage.setItem(key, JSON.stringify(rows));
  render();
}
function render() {
  document.querySelector("strong").textContent = summary(rows);
  list.replaceChildren();
  for (const row of select(rows, search.value)) {
    const li = document.createElement("li");
    const text = document.createElement("span");
    text.textContent = label(row);
    li.append(text);
    function action(name, handler) {
      const button = document.createElement("button");
      button.textContent = name;
      button.onclick = () => { handler(); save(); };
      li.append(button);
    }
    ${toggle ? 'action(row.done ? "Undo" : "Complete", () => { row.done = !row.done; });' : ''}
    action("Delete", () => { rows = rows.filter(r => r !== row); });
    list.append(li);
  }
}
search.oninput = render;
document.querySelector("form").onsubmit = event => {
  event.preventDefault();
  const fields = new FormData(event.target);
  try {
    rows.push(entry(fields.get("text"), fields.get("amount")));
    search.value = "";
    save();
    event.target.reset();
  } catch(error) { alert(error.message); }
};
render();
`
  const file = react ? 'app.jsx' : 'app.js'
  return {
    [file]: app,
    'style.css': css,
    'index.html': `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${name}</title>
  <link rel="stylesheet" href="./style.css">
</head>
<body>
  <main>${
    react
      ? ''
      : `
    <h1>${name}</h1>
    <strong></strong>
    <form>${inputs}</form>
    <input id="search" placeholder="Search" aria-label="Search">
    <ul></ul>
  `
  }</main>
  <script type="module" src="./${file}"></script>
</body>
</html>`,
  }
}

function implement(p: Plan): Files {
  const commands = p.cli
    ? `node app.js add "Example"${p.kind === 'expense' ? ' 12.50' : ''}
node app.js list "exam"
${['task', 'item'].includes(p.kind) ? 'node app.js toggle 1\n' : ''}node app.js delete 1`
    : p.react
      ? 'npm install\nnpm run dev'
      : 'python3 -m http.server 5173 --bind 127.0.0.1'
  return {
    'model.js': model(p),
    'package.json': JSON.stringify(
      {
        name: p.kind + '-starter',
        private: true,
        type: 'module',
        scripts: { test: 'node --test', ...(p.react ? { dev: 'vite', build: 'vite build' } : {}) },
        ...(p.react
          ? {
              dependencies: { react: '^19.0.0', 'react-dom': '^19.0.0' },
              devDependencies: { vite: '^8.0.0' },
            }
          : {}),
      },
      null,
      2,
    ),
    ...(p.cli ? { 'app.js': cli } : web(p)),
    'README.md': `# ${p.name}

${p.feature} This is a local starter using ${p.target}.

## Quick start

Use Node 22.18+ for tests${p.cli || p.react ? ' and the app.' : '. Serve the web app with Python 3.'}

~~~sh
${commands}
~~~

${p.cli ? 'Run from the same working directory to reuse entries.json.' : 'Open http://localhost:5173 in your browser. Data stays in browser storage.'}

Run npm test to verify the model. See docs/ for scope, design and limitations.`,
  }
}

export function starter(input: Brief) {
  const p = plan(input)
  const storage = p.cli ? 'a local JSON file' : 'browser local storage'
  const source = p.cli ? 'app.js' : p.react ? 'app.jsx' : 'app.js'
  return [
    () => {
      const scope = `Add, search, and delete entries. ${p.feature} Keep entries in ${storage}.`
      return {
        summary: `Selected the ${p.name.toLowerCase()} starter. ${scope}`,
        files: {
          'docs/requirements.md': `# ${p.name}\n\n## Requested brief\n\n${input.brief}\n\n## Starter scope\n\n${scope}\n\nOther requested features are out of scope for this template.`,
        },
      }
    },
    () => ({
      summary: `Selected ${p.target} with ${storage}.`,
      files: {
        'docs/architecture.md': `# Architecture\n\n${p.target}. ${source} handles input and saves to ${storage}. model.js validates entries, filters records and calculates summaries. No server or user accounts are required.`,
      },
    }),
    () => ({
      summary: `Built the ${p.name.toLowerCase()} and added setup instructions.`,
      files: implement(p),
    }),
    () => ({
      summary: 'Added automated tests for validation, search, and summaries.',
      files: {
        'docs/testing.md': `# Testing\n\nRun npm test using Node 22.18+. Manually add an entry, search for it, reopen the app to verify persistence, then delete it.`,
        'model.test.js': `import test from "node:test";
import assert from "node:assert/strict";
import { entry, select, summary } from "./model.js";
test("reject invalid input", () => {
  assert.throws(() => entry(" ", 2));
  ${p.kind === 'expense' ? 'assert.throws(() => entry("Invalid", -1));' : ''}
});
test("case insensitive search", () => {
  const row = entry(" Example ", 4);
  assert.equal(row.text, "Example");
  assert.deepEqual(select([row], "XAM"), [row]);
  assert.deepEqual(select([row], "none"), []);
});
test("summary", () => {
  assert.equal(summary([entry("One", 2.5)]), "${p.kind === 'expense' ? 'Total $2.50' : p.kind === 'note' ? '1 note' : '0 of 1 completed'}");
});`,
      },
    }),
    (files: Files) => {
      const missing = [
        source,
        'model.js',
        'package.json',
        'model.test.js',
        'README.md',
        ...(p.cli ? [] : ['index.html', 'style.css']),
      ].filter((f) => !files[f])
      if (missing.length) throw new Error('Missing starter files')
      return {
        summary: 'Verified the starter file set and documented limitations.',
        files: {
          'docs/review.md': `# Starter review\n\nRequired source, setup and test files are present. This template covers the starter scope in requirements.md only. Data is stored in ${storage} without authentication or backups. Run the tests and review requirements before use.`,
        },
      }
    },
  ] as Array<(files: Files) => { summary: string; files: Files }>
}
