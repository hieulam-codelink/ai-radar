import { Group, List, Row, Table, Terms } from './parts'

const parts = [
  ['Collector', 'Reads each source, saves the original, lists what is new', 'TypeScript script'],
  ['Database', 'Keeps every fact and where it came from', 'SQLite, one file'],
  ['API server', 'Lets the page and the agents read data and record decisions', 'Hono'],
  ['Web page', 'Shows results, news and decisions', 'React, already here'],
  ['Test runner', 'Runs models and harnesses on our tasks', 'Harbor, needs Docker'],
]

const options = [
  ['Hono, Drizzle, SQLite', 'Same language as the page. Small, and we control the audit rules', 'We build the approval screen ourselves', 'Pick'],
  ['PocketBase', 'API, login and admin screen are ready made', 'Before version 1.0, and its makers advise against critical use', 'Backup'],
  ['FastAPI, Postgres', 'Strong for data work, good with many users', 'A second language and a database server to run', 'Later, if we outgrow SQLite'],
]

const steps = [
  ['Fetch', 'Read the source, using its official API where there is one'],
  ['Save', 'Keep the original as a file that never changes'],
  ['Find', 'List each new model, score, price or article as a “finding”'],
  ['Decide', 'You choose it for Slack, or skip it'],
  ['Share', 'Your choices go to Slack when you press Send'],
]

const access = [
  ['Official API, file or feed', 'Always the first choice', 'OpenRouter, Hugging Face, Epoch AI'],
  ['Simple fetch', 'The page and its terms allow it', 'Terminal-Bench, vendor posts'],
  ['Browser tool', 'The page only works with JavaScript', 'None so far'],
  ['Paid API or subscription', 'The site blocks bots or forbids scraping', 'X'],
  ['By hand', 'We need it only now and then', 'A single article'],
]

const api = [
  ['GET /api/findings?status=new', 'What is waiting for a decision'],
  ['POST /api/findings/:id/decision', 'Choose or skip a finding, with a name'],
  ['POST /api/collect', 'Collect now'],
  ['POST /api/slack/send', 'Send the chosen findings'],
  ['GET /api/results', 'Scores checked by two or more independent sources'],
  ['GET /api/compare?benchmark=…', 'Every model on one benchmark, with its label'],
  ['GET /api/models/:id/evidence', 'All scores for a model and their sources'],
  ['GET /api/sources', 'Which sources work, and when we last read them'],
  ['GET /api/runs', 'Our own test results, by model and harness'],
  ['POST /api/runs', 'Save the result of one of our tests'],
  ['POST /api/verdicts', 'Save a main or backup choice'],
]

const schema = [
  ['sources', 'A place we read', 'kind, url, how we read it, terms checked on, last worked on'],
  ['snapshots', 'One saved original', 'source, fetched at, fingerprint, file'],
  ['findings', 'Something new we found', 'kind, title, link, summary, status'],
  ['models', 'One exact model version', 'name, family, vendor, open-weight, licence'],
  ['model_names', 'What a name meant, and when', 'source, name, exact build, model, from date, to date'],
  ['harnesses', 'One harness version', 'name, version'],
  ['benchmarks', 'One benchmark version', 'name, version, domain, unit'],
  ['prices', 'A price from a given date', 'model, host, input, output, valid from'],
  ['scores', 'One outside result', 'model, benchmark, harness, effort, value, margin, three dates, snapshot'],
  ['tasks', 'One of our own tests', 'domain, repo, start commit, prompt, check command'],
  ['rounds', 'One dated set of tests', 'name, start date, reason'],
  ['runs', 'One attempt at a task', 'round, model asked for, model that answered, host, harness, effort, passed, three working style checks, cost, time, log'],
  ['verdicts', 'One decision about a model', 'domain, choice, reason, decided by'],
  ['events', 'One line of history', 'when, who, what, reason'],
]

export function Technical() {
  return (
    <>
      <header>
        <h1>How we build it</h1>
        <p>AI Radar technical draft for review, 24 December 2026</p>
      </header>
      <main>
        <Group title="The parts" goal="Keep it small: one program and one database file, on one computer.">
          <Row n="T1" title="What runs">
            <Table label="Parts of the system" columns={['Part', 'Job', 'Tool']} rows={parts} />
          </Row>
          <Row n="T2" title="Framework">
            <Table label="Framework options" columns={['Option', 'Good', 'Not so good', 'Choice']} rows={options} />
          </Row>
        </Group>

        <Group title="The data" goal="Every fact can be traced back to where we found it.">
          <Row n="T3" title="Reading sources">
            <Table label="Ways to read a source" columns={['Way', 'When', 'Example']} rows={access} />
            <p>If a site says no to bots, we don’t work around it. We pay, ask, or use another source.</p>
            <p>If a source fails or suddenly returns far less, we keep the old data and mark the source as broken.</p>
          </Row>
          <Row n="T4" title="From source to fact">
            <ol className="flow">
              {steps.map(([step, meaning]) => <li key={step}><strong>{step}</strong> {meaning}</li>)}
            </ol>
            <p>Scores from a table we already trust go in automatically. Everything new waits for your decision before it reaches Slack.</p>
          </Row>
          <Row n="T5" title="Time and versions">
            <p>A model name alone isn’t enough. Within months, the model behind it, the harness or the service can change.</p>
            <List
              items={[
                'Every score keeps the exact model build, harness version, benchmark version and effort',
                'It also keeps three dates: tested, published, and first seen by us. If a source hides the test date, we say “unknown”',
                'Our own tests are grouped into dated rounds, such as “December 2026”',
                'We only compare models within the same round',
                'A score is marked “Old” after 90 days, or when the build or harness changes',
                'We test our main and backup picks again every month',
              ]}
            />
            <p className="note">
              Example: DeepSeek’s API name “deepseek-flash” moved from build 1017 to{' '}
              <a href="https://api-docs.deepseek.com/updates">build 1214</a> on 14 December 2026. On the official
              Terminal-Bench 4.1 board, those builds score 38.5 and 57.0.
            </p>
          </Row>
          <Row n="T6" title="Audit">
            <List
              items={[
                'Scores, runs, prices, verdicts and history can only be added, never edited or deleted',
                'A mistake is fixed by adding a new row that replaces the old one',
                'Every score links to the saved original it came from',
                'Every decision records who made it (you, an agent or a job) and when',
                'Labels such as “Agreed” are calculated from the scores, so they can’t go out of date',
              ]}
            />
          </Row>
          <Row n="T7" title="REST API">
            <Table label="API addresses" columns={['Address', 'What it does']} rows={api} />
            <p>There is no address for editing or deleting a score.</p>
          </Row>
        </Group>

        <Group title="The schema" goal="14 tables: evidence, catalogue, results and history.">
          <Row n="T8" title="Tables">
            <Table label="Database tables" columns={['Table', 'One row is', 'Main columns']} rows={schema} />
          </Row>
          <Row n="T9" title="Changing it">
            <List
              items={[
                'The schema lives in one TypeScript file',
                'Drizzle turns each change into a numbered SQL file. We never edit an old one',
                'Back up the database file before each change',
                'After each change, a test checks that saved scores still can’t be edited',
              ]}
            />
          </Row>
        </Group>

        <Group title="Running it" goal="Start on your computer. Go online only when someone else needs it.">
          <Row n="T10" title="Now and later">
            <Terms
              items={[
                ['Now', 'Runs on your computer. Collects at 08:00, 13:00 and 18:00, with a daily backup'],
                ['Next', 'Connect your Slack channel, then run the first test round'],
                ['Later', 'Slack recommendations for a client project, then a small server and a login if others need it'],
              ]}
            />
          </Row>
        </Group>
      </main>
    </>
  )
}
