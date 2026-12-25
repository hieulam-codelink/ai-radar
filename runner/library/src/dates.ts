const DAY = 24 * 60 * 60 * 1000

export const addDays = (day: string, count: number) => new Date(Date.parse(day) + count * DAY).toISOString().slice(0, 10)

export const isSunday = (day: string) => new Date(day).getUTCDay() === 0
