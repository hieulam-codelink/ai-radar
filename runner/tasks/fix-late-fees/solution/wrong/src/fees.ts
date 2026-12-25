import { addDays, isSunday } from './dates.ts'
import type { Loan } from './loans.ts'

const PER_DAY = 50
const MOST = 1000

/** How many open days a loan is late. The library is closed on Sundays and holidays. */
export function lateDays(due: string, until: string, holidays: string[]) {
  let days = 0
  for (let day = due; day <= until; day = addDays(day, 1)) {
    if (!isSunday(day) && !holidays.includes(day)) days++
  }
  return days
}

/** The late fee in cents. A book that is still out has no fee yet. */
export const lateFee = (loan: Loan, holidays: string[]) =>
  loan.returned === null || loan.returned === loan.due ? 0 : Math.min(lateDays(loan.due, loan.returned, holidays) * PER_DAY, MOST)
