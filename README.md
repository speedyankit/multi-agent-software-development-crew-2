# CrewForge

A development workspace that turns a project brief into requirements, a design, source files, tests, and a review. Follow five agents as they work, inspect the files in your browser, and download the project as a ZIP.

![CrewForge workspace showing the five agents, project brief and activity panel](docs/workspace.png)

## Quick start

Install [Node.js](https://nodejs.org/) 22.18 or later. Node 24 LTS is recommended.

```sh
git clone https://github.com/speedyankit/multi-agent-software-development-crew-2.git
cd multi-agent-software-development-crew-2
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Choose **Use example → Expense tracker**, keep **Local starter** selected, and click **Run crew**. Open **View files** to inspect the result or **Download ZIP** to get the project. Each project includes its own README.

## Choose a generation mode

| Mode          | What you get                                                                                                              | Setup                                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Local starter | Built-in templates for tasks, expenses, notes, or a generic list. Choose HTML/CSS/JavaScript, React, or a Node CLI.       | No API key or model calls. The brief selects a template. Extra requirements are preserved in the requirements document. |
| AI            | Five role-specific model calls for a custom brief. Each role receives the preceding files. The reviewer can return fixes. | Open **Settings** to enter a personal OpenAI API key, or set a server key in `.env`.                                    |

With AI enabled, open **Configure crew** to add role-specific instructions. Leave **Tech stack** on **Auto-select** to let the architect choose a stack, or specify one in the brief.

### Server configuration

Copy `.env.example` to `.env`, uncomment the settings you need, and restart the server. Keep keys out of version control.

| Variable          | Purpose                                                                                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `OPENAI_API_KEY`  | Optional server credential. Anyone with access to this server can use its configured model.                                                                                                            |
| `OPENAI_MODEL`    | Defaults to `gpt-4.1-mini`.                                                                                                                                                                            |
| `OPENAI_BASE_URL` | Optional OpenAI-compatible API root ending in `/v1`. The provider must support Chat Completions and JSON object mode. Setting this disables personal browser keys. Use a server key for that provider. |
| `HOST`, `PORT`    | Default to `127.0.0.1` and `3000`.                                                                                                                                                                     |

Each completed AI run uses five to ten provider requests. Invalid file responses get one retry per role. Requests time out after 150 seconds each. Stopping a run cancels the active request and skips remaining roles. The provider may charge for work already started.

## Agent handoffs

| Agent           | Responsibility                                      | Main deliverable                       |
| --------------- | --------------------------------------------------- | -------------------------------------- |
| Product Manager | Define scope, user flows, and acceptance criteria   | `docs/requirements.md`                 |
| Architect       | Choose components, data contracts, and file layout  | `docs/architecture.md`                 |
| Developer       | Implement the project and explain how to run it     | Source files and `README.md`           |
| QA Engineer     | Write automated tests and manual verification steps | Tests and `docs/testing.md`            |
| Reviewer        | Compare code against requirements and flag risks    | `docs/review.md` and optional AI fixes |

The Express server streams newline-delimited JSON from `POST /api/run` to the React client. Each event updates the pipeline and file viewer. The server validates file paths and expected deliverables and checks syntax for JavaScript, TypeScript, JSX, TSX, and JSON. Syntax findings appear as **Needs review**.

**Completed** means the pipeline finished without detected syntax errors. The server never executes generated code or tests. Inspect the result, including install scripts, and run it in an isolated environment before relying on it. Keep projects small. The serialized file map is capped at 240,000 characters.

## Privacy and storage

- This is a single-user tool. Use localhost or a trusted private HTTPS deployment with access controls. The app has no built-in login.
- The last 12 runs, including briefs and files, are saved in browser storage. Use **Run history** to reopen or delete a run. Download anything important before clearing browser data.
- Personal API keys stay in tab memory and are sent through the server for AI requests. Reloading clears the key. AI runs share your brief, agent instructions, and prior artifacts with the selected provider. Keep secrets out of project content.
- Run output is held in memory on the server during generation. The app does not push generated projects to GitHub.

## Development

```sh
npm test       # Check the pipeline, mocked provider, and generated templates
npm run build  # Type-check and bundle the web app
npm start      # Serve the production bundle and API
```

The tests use a mocked model and require no credentials. They run the generated model tests for all 12 built-in template and stack combinations and exercise the CLI commands. Only the known local templates are executed.

The UI is in `src/`. The shared role and event definitions are in `src/shared.ts`. The orchestration and model adapter are in `server/crew.ts`, and offline templates are in `server/starter.ts`.
