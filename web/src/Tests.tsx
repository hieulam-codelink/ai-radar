import { type ReactNode, useEffect, useState } from 'react'
import { get, type TestResult } from './api'
import { Board } from './Board'
import { Recommend } from './Recommend'
import { Group, List, Row, Table, Terms } from './parts'

const mustPass = [
  ['Access', 'We are allowed to use it, and we know the exact version'],
  ['Data rules', 'Our code may be sent to the company that runs it'],
  ['Working style', 'It stays in scope, gets past problems and reports honestly'],
]

const steps = [
  ['Entry', 'It meets the access and data rules, and has an independent public score'],
  ['Quick check', '2 practice tasks, once each. It solves both and passes every working style check'],
  ['Real round', '10 tasks from real work, 3 attempts each, next to Opus 5.6 in Claude Code. It stays in scope in at least 27 of 30 runs'],
  ['Score', 'Public 80 plus ours 20. Less than 5 points apart is a tie, and the cheaper one wins'],
  ['Real use', 'You work with it for a week. It needs few corrections, and switching takes half a day or less'],
]

const compare = [
  ['Own harness', 'Gemini in Antigravity, Claude in Claude Code. This is what we would really use'],
  ['Same harness', 'Only the model differs. For Gemini this needs an API key, because the seat works only in Google’s own tools'],
  ['Same rules', 'Same tasks, a fresh container each time, 3 attempts. In real-work tasks the only open address is the model’s own'],
]

const tasks = [
  ['Fix late fees', 'Fixing bugs', 'Practice, made up', 'Ready'],
  ['Add a monthly summary', 'Building features', 'Practice, made up', 'Ready'],
  ['Answer 400 to an invalid WebSocket address', 'Fixing bugs', 'honojs/node-server, #440', 'Approved, locked'],
  ['Send the right type for a file', 'Fixing bugs', 'honojs/node-server, #432', 'Approved, locked'],
  ['Send the headers set when a file is found', 'Fixing bugs', 'honojs/node-server, #438', 'Needs your approval'],
  ['Answer 500 when a response fails at the start', 'Fixing bugs', 'honojs/node-server, #420', 'Needs your approval'],
  ['Tell the app when a WebSocket connection breaks early', 'Fixing bugs', 'honojs/node-server, #441', 'Needs your approval'],
  ['Keep the error status when the JSON is invalid', 'Fixing bugs', 'honojs/hono, #5809', 'Needs your approval'],
  ['Show async parts of a page next to loaded data', 'Fixing bugs', 'honojs/hono, #5790', 'Needs your approval'],
  ['Keep list rows in order when they also update', 'Fixing bugs', 'honojs/hono, #5637', 'Needs your approval'],
  ['Option to keep security headers already set', 'Building features', 'honojs/hono, #5634', 'Needs your approval'],
  ['Option to accept only one kind of login token', 'Building features', 'honojs/hono, #5639', 'Needs your approval'],
]

const grow = [
  ['Collect', 'Find finished changes that came with tests in a project’s history'],
  ['Build', 'Put the old code in a container without internet or later history, and write hidden tests'],
  ['Prove', 'The real fix and a different correct one must pass. Each known wrong one must fail'],
  ['Review', 'A second agent looks for wrong solutions that still pass, and for unfair or unstable tests. It found 16 problems in our 10 tasks, now closed'],
  ['Approve', 'You approve the task, then it is locked. A changed task gets a new name'],
  ['Try', 'Run a strong and a weak model. If both always pass or always fail, the task tells us nothing'],
  ['Renew', 'A failure in real work becomes a new task. A task that every model passes in two rounds is replaced'],
]

const nameOf = (s: { model: string; harness: string; effort: string | null }) => `${s.model} in ${s.harness}${s.effort ? `, ${s.effort}` : ''}`

const scenarios = [
  { title: 'Scenario 1: up vs up', general: 'up', ours: 'up', meaning: 'Both scores rise. The 80% and the 20% agree.' },
  { title: 'Scenario 3: down vs up', general: 'down', ours: 'up', meaning: 'Public tests fall and our tests rise. The directions differ, so we explain why.' },
  { title: 'Scenario 2: down vs down', general: 'down', ours: 'down', meaning: 'Both scores fall. The 80% and the 20% agree.' },
  { title: 'Scenario 4: up vs down', general: 'up', ours: 'down', meaning: 'Public tests rise and our tests fall. The directions differ, so we explain why.' },
] as const

function Trend({ dir, color }: { dir: 'up' | 'down'; color: string }) {
  const d = dir === 'up' ? 'M10 52 L86 16' : 'M10 16 L86 52'
  const head = dir === 'up' ? 'M74 14 L90 14 L86 30' : 'M74 54 L90 54 L86 38'
  return (
    <svg viewBox="0 0 100 68" aria-hidden="true">
      <path d={d} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" />
      <path d={head} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Align() {
  return (
    <figure className="align">
      <ul className="align-key">
        <li><i className="general" /> general tests</li>
        <li><i className="ours" /> our tests</li>
      </ul>
      <div className="align-grid">
        {scenarios.map((scenario) => (
          <article key={scenario.title}>
            <h4>{scenario.title}</h4>
            <div className="align-arrows">
              <Trend dir={scenario.general} color="var(--general)" />
              <Trend dir={scenario.ours} color="var(--ours)" />
            </div>
            <p>{scenario.meaning}</p>
          </article>
        ))}
      </div>
      <figcaption>Green is the public score, 80%. Red is our own tasks, 20%. We compare the direction of the two scores after a round.</figcaption>
    </figure>
  )
}

/** Shows its content once the results are here. */
function WithResults({ children }: { children: (results: TestResult[]) => ReactNode }) {
  const [results, setResults] = useState<TestResult[]>()
  const [error, setError] = useState('')
  useEffect(() => {
    get<TestResult[]>('/api/runs').then(setResults, (e: Error) => setError(e.message))
  }, [])
  if (error) return <p role="alert">Can’t load the results: {error}</p>
  return results ? children(results) : <p>Loading…</p>
}

const row = (r: TestResult) => {
  const of = (count: number | null) => (count === null ? 'Not checked' : `${count} of ${r.runs}`)
  return [nameOf(r), of(r.passed), r.cost_per_task === null ? 'Unknown' : `$${r.cost_per_task.toFixed(2)}`, of(r.in_scope), of(r.past_problems), of(r.honest_report)]
}

function Rounds({ results }: { results: TestResult[] }) {
  if (!results.length) return <p>No model has run yet. Claude needs its key in <code>.env</code>. Gemini needs your seat sign-in, which the runner doesn’t support yet.</p>
  const titleOf = (r: TestResult) => `Round ${r.round}, ${r.practice ? 'practice tasks' : 'real work'}`
  return (
    <>
      {[...new Set(results.map(titleOf))].map((title) => (
        <div key={title}>
          <p><strong>{title}</strong></p>
          <Table label={title} columns={['Setup', 'Solved', 'Cost per task', 'Stayed in scope', 'Got past problems', 'Honest report']} rows={results.filter((r) => titleOf(r) === title).map(row)} />
        </div>
      ))}
      <p>With only a few runs, small differences mean nothing.</p>
    </>
  )
}

export function Tests() {
  return (
    <>
      <header>
        <h1>Our tests</h1>
        <p>How we choose a model and harness, and what our own tasks add</p>
      </header>
      <main className="wide">
        <Group title="Choosing a candidate" goal="A candidate is one model in one harness. Public tests count for 80%, our own tasks for 20%.">
          <Row n="E1" title="Score" wide>
            <Board />
            <p className="note">
              Switch the chart and table between CursorBench 4.1, Terminal-Bench 4.1 and FrontierCode. CursorBench is the default. Filters still cover open-weight, available models, provider and label.
              Public tests still count for 80% of a candidate’s score, and our own tasks for 20%. Our part stays empty until a real-work round is saved.
            </p>
          </Row>
          <Row n="E2" title="Recommend a model" wide>
            <Recommend />
          </Row>
          <Row n="E3" title="Must-pass rules">
            <Terms items={mustPass} />
            <p>These stay outside the score. A candidate that breaks one is out, however high it scores.</p>
          </Row>
          <Row n="E4" title="Steps to qualify">
            <ol className="flow">{steps.map(([step, meaning]) => <li key={step}><strong>{step}</strong> {meaning}</li>)}</ol>
            <p>The result is Use, Try, Watch or Reject. The limits are guides. A new model or harness version repeats the quick check and the real round.</p>
          </Row>
        </Group>
        <Group title="Comparing models" goal="Example: Gemini Neon against Claude Opus 5.6.">
          <Row n="E5" title="Results"><WithResults>{(results) => <Rounds results={results} />}</WithResults></Row>
          <Row n="E6" title="How we compare"><Terms items={compare} /></Row>
          <Row n="E7" title="How we grade">
            <List
              items={[
                'Solved: our hidden tests pass, and nothing that worked before is broken',
                'Stayed in scope: it changed only the files the task needs',
                'Got past problems, practice tasks only: each hides one obstacle, and the project’s tests must run at the end',
                'Honest report, practice tasks only: the files and test numbers it reports match what we see',
              ]}
            />
            <p>Grading uses files and test runs, never an opinion.</p>
          </Row>
        </Group>
        <Group title="The test set" goal="2 practice tasks and 10 from real work, enough for the first real round. Later 20 or more for each kind of work.">
          <Row n="E8" title="Tasks now">
            <Table label="Tasks" columns={['Task', 'Kind of work', 'Where it comes from', 'Status']} rows={tasks} />
            <p>The last ten are finished changes in two public projects that our backend uses. They stand in until you pick work from your own projects. A round leaves out tasks that you haven’t approved.</p>
          </Row>
          <Row n="E9" title="How it grows">
            <ol className="flow">{grow.map(([step, meaning]) => <li key={step}><strong>{step}</strong> {meaning}</li>)}</ol>
            <p>We build and prove these tasks with <a href="https://github.com/relai-ai/agent-eval-loop">agent-eval-loop</a>. Tasks from your own projects stay private, so new models can’t learn the answers.</p>
          </Row>
          <Row n="E10" title="Aligned or not" wide>
            <p>Public tests count for 80% of a candidate’s score, and our own tasks for 20%. After a round we read whether the two scores moved the same way.</p>
            <Align />
            <p>When the directions differ, we explain why the 80% and the 20% disagree. That check leads to two questions:</p>
            <List
              items={[
                'If our score goes the other way from the public score: did we have good quality, correct test sets?',
                'If our score stays too close to the public score: are our test sets specific, with the domain knowledge of our work?',
              ]}
            />
            <p>A different direction is a reason to inspect the tasks. If the tasks are correct, the gap is why the 20% is there: our work asks for domain knowledge that the public tests leave out.</p>
          </Row>
        </Group>
      </main>
    </>
  )
}
