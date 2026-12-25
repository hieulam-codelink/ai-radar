import { useEffect, useState } from 'react'
import { get, post, when, type Health } from './api'
import { Group, Row, Table, Terms } from './parts'

type Goal = 'value' | 'budget' | 'capability'
type Pick = {
  title: string
  vendor: string
  flagship: boolean
  public_score: number
  cost: number | null
  reason: string
}
type Answer = { pick: Pick | null; note: string }

const goals: { id: Goal; name: string; about: string }[] = [
  { id: 'value', name: 'All-around value', about: 'Longest arrow: score and cost together. This is the best model for 25 December.' },
  { id: 'capability', name: 'Maximum capability', about: 'Highest CursorBench 4.1 score.' },
  { id: 'budget', name: 'Budget first', about: 'Cheapest model within 15 points of the top score.' },
]

const money = (n: number | null) => (n == null ? 'Unknown' : `$${n.toFixed(2)}`)

export function Summary() {
  const [picks, setPicks] = useState<Partial<Record<Goal, Pick>>>({})
  const [health, setHealth] = useState<Health | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      get<Health>('/api/health'),
      ...goals.map((goal) => post<Answer>('/api/recommend', { goal: goal.id })),
    ]).then(([nextHealth, ...answers]) => {
      setHealth(nextHealth)
      setPicks(Object.fromEntries(goals.map((goal, i) => [goal.id, answers[i].pick])))
    }, (e: Error) => setError(e.message))
  }, [])

  const best = picks.value
  const rows = goals.flatMap((goal) => {
    const pick = picks[goal.id]
    return pick ? [[goal.name, pick.title, pick.vendor, pick.public_score.toFixed(1), money(pick.cost)]] : []
  })

  return (
    <>
      <header>
        <h1>Summary</h1>
        <p>Best model recorded on 25 December 2026</p>
      </header>
      <main>
        {error && <p role="alert">Can’t load the summary: {error}</p>}
        {!error && !best && <p>Loading…</p>}
        {best && (
          <>
            <Group title="Best model" goal="All-around value on CursorBench 4.1: the longest arrow, score and cost together.">
              <Row n="M1" title={best.title}>
                <p className="goal">{best.title}</p>
                <Terms
                  items={[
                    ['Provider', best.vendor],
                    ['Score', `${best.public_score.toFixed(1)} on CursorBench 4.1`],
                    ['Cost', `${money(best.cost)} per task`],
                    ['Why', best.reason],
                  ]}
                />
                <p>Recorded from the board collected on 25 December 2026. Our own 20% is still empty, so this pick uses the public score and cost.</p>
              </Row>
            </Group>

            <Group title="The other two picks" goal="The same board also names a highest-score model and a budget model.">
              <Row n="M2" title="Three ways to pick">
                <Table label="Best models on 25 December" columns={['Pick for', 'Model', 'Provider', 'Score', 'Cost / task']} rows={rows} />
                <p>Maximum capability is the highest score. Budget first is the cheapest model that stays within 15 points of that top score.</p>
              </Row>
            </Group>

            <Group title="What this record covers" goal="A public coding-agent score from 25 December. Our own tasks have not been run yet.">
              <Row n="M3" title="Limits">
                <Terms
                  items={[
                    ['Source', 'CursorBench 4.1, collected on 25 December 2026'],
                    ['Last collected', health?.last_collected_at ? when(health.last_collected_at) : 'Unknown'],
                    ['Our tasks', 'No model has run our tasks yet'],
                    ['Next', 'Run the first real round, then read this pick again with the 80/20 score'],
                  ]}
                />
                <p>Open <a href="#/tests">Our tests</a> to change the pick, the provider, or the model list.</p>
              </Row>
            </Group>
          </>
        )}
      </main>
    </>
  )
}
