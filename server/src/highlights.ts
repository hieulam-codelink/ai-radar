/** The model families and harnesses this project follows. Change these two lines to change what gets highlighted. */
const MODELS = /\b(claude|opus|sonnet|gemini|gpt|deepseek|kimi|glm|qwen)(?![a-z])/i
const HARNESSES = /^(hermes agent|opencode|pi|claude code) /i

/** Why an item is a highlight, in words for the page. Null when it isn't one. */
export function highlight({ kind, title, label }: { kind: string; title: string; label?: string }): string | null {
  const followed = MODELS.test(title)
  // A name ending in "Latest" only points to another model, so it isn't news by itself.
  if (kind === 'model') return followed && !/latest$/i.test(title) ? 'A new model from a family we follow' : null
  if (kind === 'build') return 'The same name now means a different model'
  if (kind === 'score') return followed ? 'A new score for a model we follow' : null
  if (kind === 'tool') return HARNESSES.test(title) ? 'A new version of a harness we test' : null
  if (kind === 'news') return followed && /\b(introducing|launch|releas|pric|benchmark|evaluat|deprecat|retir)/i.test(title) ? 'Big news about a model we follow' : null
  if (kind === 'result') return followed && label === 'Disputed' ? 'Sources disagree about a model we follow' : null
  return null
}
