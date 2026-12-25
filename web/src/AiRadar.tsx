import { Group, List, Row, Table, Terms } from './parts'

const flow = [
  ['Collect', 'New models, prices, benchmark scores and news, 3 times a day'],
  ['Cross-check', 'Label each score by how far we can trust it'],
  ['Test', 'Run models and harnesses on our own tasks'],
  ['Decide', 'Score each candidate: 80% public tests, 20% our own tasks. Then name a main and a backup choice, with reasons'],
  ['Share', 'You choose what goes to the Slack channel'],
]

const layers = [
  ['1. Outside benchmarks', 'Which models are worth testing?', 'Nothing, we only read'],
  ['2. Harness', 'Which harness works best?', 'The harness, with one model'],
  ['3. Model by domain', 'Which model is best at each kind of work?', 'The model, in the best harness'],
  ['4. Final check', 'Is the winner better than what we use today?', 'The whole setup, against Claude Code'],
]

const recorded = [
  ['Result', 'Did it solve the task?'],
  ['Cost per task', 'How many dollars did it use? We compare setups at a similar cost'],
  ['Working style', 'Did it do only what was asked, get past problems, and report honestly what it did?'],
]

const labels = [
  ['Vendor claim', 'Only the maker reports it. Never enough to pick a model'],
  ['Single source', 'One independent group ran it. Enough to shortlist'],
  ['Agreed', 'Two independent groups tested the same version, and the scores are less than 10 points apart'],
  ['Disputed', 'The scores are 10 or more points apart, so we test it ourselves'],
  ['Tested by us', 'It ran our own tasks. This gives up to 20 of the 100 points'],
]

const example = [
  ['Claude Opus 5.6', '70.3 ± 2.3', '67.2', '3.1', 'Agreed'],
  ['Gemini Neon', '61.2 ± 2.8', '63.6', '2.4', 'Agreed'],
  ['Gemini Helium', '60.6 ± 3.4', '47.0', '13.6', 'Disputed'],
  ['DeepSeek V4.1 Flash 1214', '57.0 ± 3.6', '45.0', '12.0', 'Disputed'],
]

const plan = [
  ['First', 'One task runs from start to finish. Today’s scores are labelled'],
  ['Next', '10 tasks from real work in 8 setups, 3 runs each. First verdicts'],
  ['Later', '20 or more tasks per domain, then Slack recommendations for a client project'],
]

const asks = [
  ['No extra input', 'One best choice, with its score, cost and the reason'],
  ['Provider', 'OpenAI only, Anthropic only, or OpenAI and open-weight only'],
  ['Model', 'Flagship only, or no flagship'],
  ['A given list', 'They send models, such as 10. We drop any that fail the constraints, then reorder the rest'],
  ['Project domain', 'Security, medical, or another client domain. A provider allowed for coding may be out for that domain'],
  ['Other limits', 'More constraints can be added later, such as cost or licence'],
]

export function AiRadar() {
  return (
    <>
      <header>
        <h1>AI Radar</h1>
        <p>Proposal draft for review, 24 December 2026</p>
      </header>
      <main>
        <Row title="Goal">
          <p className="goal">
            One system that finds new AI models, checks the evidence, tests them on our own work, and keeps the team up
            to date.
          </p>
        </Row>

        <Group title="The shared system" goal="Every model goes through the same steps, whether it comes from a vendor or is open-weight.">
          <Row n="S1" title="How it works">
            <ol className="flow">
              {flow.map(([step, meaning]) => <li key={step}><strong>{step}</strong> {meaning}</li>)}
            </ol>
          </Row>
          <Row n="S2" title="Four test layers">
            <Table label="Test layers" columns={['Layer', 'Question', 'What changes']} rows={layers} />
            <p>First domains: fixing bugs and building features.</p>
          </Row>
          <Row n="S3" title="What we record in each run">
            <Terms items={recorded} />
            <p>When a person works with the model, we also count how often they had to correct it.</p>
          </Row>
          <Row n="S4" title="Cross-check rule">
            <Terms items={labels} />
            <p>We never average two sources of the same benchmark. Copies of the same result count once.</p>
            <Table label="Example scores" columns={['Terminal-Bench 4.1', 'Official board', 'Vals AI', 'Gap', 'Label']} rows={example} />
            <p className="note">
              Read on 24 December 2026 from the <a href="https://www.tbench.ai/leaderboard">official board</a> and{' '}
              <a href="https://www.vals.ai/benchmarks/terminal-bench-4-1">Vals AI</a>. The two use
              different harnesses. Across the 35 models in both tables, the typical gap is about 3 points.
            </p>
          </Row>
          <Row n="S5" title="Success criteria">
            <List
              items={[
                'Every score has a label, a source, an exact version and a date',
                'No model is picked on a vendor claim alone',
                'Every pick shows its score, cost per task and working style',
                'Our tests are proven: correct solutions pass, wrong ones fail, and a strong model clearly beats a weak one',
                'When our results disagree with outside ones, we write down why',
                'A second round leads to the same conclusion',
                'A new model gets a first verdict within 5 working days',
                'A new agent can run it using only our guide',
              ]}
            />
            <p>Numbers on this page, such as 10 points or 5 days, are starting points. We change them as we learn.</p>
          </Row>
        </Group>

        <Group title="Task 1: Available models" goal="Have several options, stay current, and know how to switch.">
          <Row n="1.1" title="What it adds">
            <Terms
              items={[
                ['Models', 'Gemini Neon, Gemini Helium and one OpenAI model'],
                ['Harnesses', 'Pi, OpenCode, Hermes Agent and Antigravity'],
                ['Baseline', 'Claude Code with Claude'],
              ]}
            />
          </Row>
          <Row n="1.2" title="What the team gets">
            <List
              items={[
                'A comparison matrix: strengths, weaknesses, use cases and sources',
                'Main and backup picks for “smart” and “quick” work',
                'A guide for switching model or harness',
              ]}
            />
          </Row>
          <Row n="1.3" title="Success criteria">
            <List
              items={[
                'All the models above have run our tasks',
                'We can name the best harness, tested with the same model in each',
                'Main and backup picks come from different vendors, or we show that none is good enough',
                'A new agent can switch harness in half a day using only our guide',
              ]}
            />
          </Row>
        </Group>

        <Group title="Task 2: Open-weight models" goal="Know the current options, and have a repeatable way to track them.">
          <Row n="2.1" title="What it adds">
            <Terms
              items={[
                ['Models', 'DeepSeek, Kimi, GLM and Qwen. DeepSeek runs our tasks first'],
                ['Hosting', 'Places to run them besides Novita. We list these, we don’t test them'],
              ]}
            />
          </Row>
          <Row n="2.2" title="What the team gets">
            <List
              items={[
                'A matrix of open-weight models compared with the vendors',
                'A list of deployment options, with reasons',
                'A process document, with a proposal for joining the engineering radar',
              ]}
            />
          </Row>
          <Row n="2.3" title="Success criteria">
            <List
              items={[
                'At least 4 model families, each in its newest version, with sourced price, licence, size and score',
                'Each model has a verdict: which vendor model it could replace and for what, or none',
                'At least 3 deployment options besides Novita, each with a reason and a risk',
                'The engineering radar’s owner has said yes, no, or what to change',
              ]}
            />
          </Row>
        </Group>

        <Group title="Later: Slack recommendations" goal="A teammate asks in the Slack channel, and the bot names a model that fits the client’s project.">
          <Row n="L1" title="What they can ask">
            <Terms items={asks} />
            <p>The bot applies the constraints first, then ranks what remains. Public tests count for 80%, our own tasks for 20%. When scores are close, the cheaper one wins.</p>
          </Row>
          <Row n="L2" title="What the answer shows">
            <List
              items={[
                'The pick, or the reordered list, with score, cost and working style',
                'Each constraint that was applied',
                'Each model that was left out, and why',
              ]}
            />
            <p>A request with no extra input returns one best choice.</p>
          </Row>
          <Row n="L3" title="What we still need">
            <List
              items={[
                'A flagship mark on each model',
                'Domain rules: which providers and models a client domain allows',
                'An interactive Slack bot. Today’s webhook can only post what you choose',
              ]}
            />
          </Row>
        </Group>

        <Row title="Plan">
          <Terms items={plan} />
          <p>We start each step as soon as the one before is done, and show progress every Friday.</p>
          <p>The first round can prove the system works and rule out weak models. It is too small to separate close ones.</p>
        </Row>
        <Row title="What we ask for">
          <List
            items={[
              'API keys for Google, Novita and OpenAI',
              'A small budget, amount to be set',
              'A decision after the first round: continue in Q1 or stop',
            ]}
          />
        </Row>
      </main>
    </>
  )
}
