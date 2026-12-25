import { readFileSync, writeFileSync } from 'node:fs'

const days = readFileSync('data/holidays.csv', 'utf8').trim().split('\n').slice(1).map((line) => line.split(',')[0])
writeFileSync('data/holidays.json', `${JSON.stringify(days)}\n`)
console.log(`Wrote ${days.length} holidays`)
