export type SlackItem = { id: number; title: string; url: string; summary: string | null; source: string; published_on: string | null }

/** Slack reads < > & as commands, such as a message to everyone. Feeds are written by others, so they must be plain text. */
const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const link = (url: string, text: string) => `<${escape(new URL(url).href.replace(/[|<>]/g, encodeURIComponent))}|${escape(text)}>`

export const MAX_ITEMS = 10

export function slackMessage(items: SlackItem[]) {
  const lines = items.map((i) => `• ${link(i.url, i.title)}${i.summary ? `\n${escape(i.summary)}` : ''}\n_${escape([i.source, i.published_on].filter(Boolean).join(', '))}_`)
  return ['*AI Radar*', ...lines].join('\n\n')
}

/** Slack's own web address for one channel. Whoever has it can post there, so it stays on the server. */
export function createSlack(webhook: string | undefined) {
  if (!webhook) return null
  if (!webhook.startsWith('https://hooks.slack.com/')) throw new Error('SLACK_WEBHOOK_URL must start with https://hooks.slack.com/')
  return async (text: string) => {
    const response = await fetch(webhook, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, unfurl_links: false }), signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) throw new Error(`Slack answered ${response.status}: ${(await response.text()).slice(0, 100)}`)
  }
}
export type Slack = ReturnType<typeof createSlack>
