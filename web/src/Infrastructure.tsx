import { useEffect, useState } from 'react'
import { get, type Health, type Source, when } from './api'
import { Group, Row, Table } from './parts'

const modules = [
  ['Web page', 'The client: shows results and decisions', 'React, nginx', 'Built'],
  ['API server', 'The backend: reads data and records decisions', 'Node, Hono', 'Built'],
  ['Collector', 'Reads the sources 3 times a day', 'Part of the API server', 'Built'],
  ['Database', 'Keeps every fact, with a daily backup', 'SQLite, one file', 'Built'],
  ['Test runner', 'Runs models and harnesses on our tasks', 'Harbor', 'Built, needs API keys'],
  ['Slack poster', 'Sends only what you choose', 'Slack webhook', 'Built, needs your channel'],
  ['Slack bot', 'Later: recommends a model for a client project, using the constraints in the request', 'Slack app', 'Planned'],
]

const commands = [
  ['After restarting the computer', 'colima start'],
  ['Start AI Radar', 'docker compose up -d --build'],
  ['Read Vals AI by hand', 'docker compose exec api node src/collect.ts vals'],
  ['Check that our tests grade correctly', 'cd runner && npm run prove'],
  ['Plan a test round, without running it', 'cd runner && npm run round'],
  ['See what is running', 'docker compose ps'],
  ['Stop, keeping the data', 'docker compose down'],
]

type BoxProps = { x: number; y: number; name: string; note: string; state?: 'built' | 'planned' }
const Box = ({ x, y, name, note, state }: BoxProps) => (
  <g>
    <rect className={`box ${state ?? ''}`} x={x} y={y} width="170" height="70" rx="8" />
    <text x={x + 85} y={y + 31} textAnchor="middle">{name}</text>
    <text className="small" x={x + 85} y={y + 51} textAnchor="middle">{note}</text>
  </g>
)

const Edge = ({ d, label, x, y, planned }: { d: string; label: string; x: number; y: number; planned?: boolean }) => (
  <g>
    <path className={`edge ${planned ? 'planned' : ''}`} d={d} markerEnd="url(#arrow)" />
    <text className="small" x={x} y={y} textAnchor="middle">{label}</text>
  </g>
)

const claim = 'You open the web page, which asks the API. The API and the collector share one database. The collector reads the outside sources. The test runner and your Slack channel are not connected yet.'

const Diagram = () => (
  <figure>
    <div className="scroll" role="region" aria-label="Diagram" tabIndex={0}>
      <svg viewBox="0 0 1040 370" role="img" aria-label={claim} fill="currentColor">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" />
          </marker>
        </defs>
        <rect className="box" x="250" y="10" width="520" height="350" rx="14" />
        <text x="274" y="40">Docker, on your computer</text>

        <Box x={2} y={80} name="You and agents" note="browser or API" />
        <Box x={2} y={250} name="Sources" note="scores, models, prices" />
        <Box x={280} y={80} name="Web page" note="React" state="built" />
        <Box x={570} y={80} name="API server" note="Hono" state="built" />
        <Box x={280} y={250} name="Collector" note="3 times a day" state="built" />
        <Box x={570} y={250} name="Database" note="SQLite" state="built" />
        <Box x={868} y={80} name="Test runner" note="Harbor" state="built" />
        <Box x={868} y={250} name="Slack" note="your channel" state="planned" />

        <Edge d="M172 115 H278" label="opens" x={211} y={105} />
        <Edge d="M450 115 H568" label="asks" x={510} y={105} />
        <Edge d="M655 150 V248" label="reads, records" x={708} y={204} />
        <Edge d="M172 285 H278" label="is read" x={211} y={275} />
        <Edge d="M450 285 H568" label="saves facts" x={510} y={275} />
        <Edge d="M868 115 H742" label="saves runs" x={819} y={105} planned />
        <Edge d="M725 150 V175 H953 V248" label="sends what you chose" x={860} y={195} planned />
      </svg>
    </div>
    <figcaption>Blue parts are built. Dashed parts aren’t connected yet.</figcaption>
  </figure>
)

type Live = { health: Health; sources: Source[] }

function LiveStatus() {
  const [live, setLive] = useState<Live | 'loading' | 'off'>('loading')

  useEffect(() => {
    Promise.all([get<Health>('/api/health'), get<Source[]>('/api/sources')])
      .then(([health, sources]) => setLive({ health, sources }), () => setLive('off'))
  }, [])

  if (live === 'loading') return <p>Checking…</p>
  if (live === 'off') return <p>The backend isn’t running. Start it with <code>docker compose up -d --build</code>.</p>

  const { health, sources } = live
  const broken = sources.filter((s) => s.state === 'broken')
  if (!health.last_collected_at) return <p>The backend is running, but nothing has been collected yet.</p>
  return (
    <>
      <dl>
        <div><dt>Models</dt><dd>{health.models}</dd></div>
        <div><dt>Scores</dt><dd>{health.scores}</dd></div>
        <div><dt>New findings</dt><dd>{health.findings_waiting} waiting for a decision</dd></div>
        <div><dt>Sources</dt><dd>{sources.length - broken.length} of {sources.length} working</dd></div>
        {health.next_run_at && <div><dt>Next collection</dt><dd>{when(health.next_run_at)}</dd></div>}
        <div><dt>Last collected</dt><dd>{when(health.last_collected_at)}</dd></div>
      </dl>
      {broken.map((s) => <p key={s.id}><strong>{s.name} is broken:</strong> {s.last_error}</p>)}
    </>
  )
}

export function Infrastructure() {
  return (
    <>
      <header>
        <h1>Infrastructure</h1>
        <p>What AI Radar is made of, and what is running now</p>
      </header>
      <main>
        <Group title="The modules" goal="Six modules are built. The Slack bot is planned. The code is in three folders: web, server and runner.">
          <Diagram />
          <Row n="I1" title="What each one does">
            <Table label="Modules" columns={['Module', 'Job', 'Built with', 'Status']} rows={modules} />
            <p>The test runner stays outside this Docker setup, because it starts a fresh container for every test.</p>
          </Row>
          <Row n="I2" title="Running now">
            <LiveStatus />
          </Row>
          <Row n="I3" title="Commands">
            <p>Run these in the project folder.</p>
            <dl>{commands.map(([what, command]) => <div key={what}><dt>{what}</dt><dd><code>{command}</code></dd></div>)}</dl>
            <p>Only this computer can reach the page and the API. There is no login yet.</p>
          </Row>
        </Group>
      </main>
    </>
  )
}
