import { lateDays, lateFee } from './fees.ts'
import { isOut, type Loan } from './loans.ts'

/** Books that are still out after their due date, most overdue first. */
export const overdue = (loans: Loan[], today: string, holidays: string[]) =>
  loans
    .filter((loan) => isOut(loan) && loan.due < today)
    .map((loan) => ({ id: loan.id, title: loan.title, daysLate: lateDays(loan.due, today, holidays) - 1 }))
    .sort((a, b) => b.daysLate - a.daysLate)

/** What happened in one month, such as "2026-03". Late fees are in cents and belong to the month of return. */
export function monthSummary(loans: Loan[], month: string, holidays: string[]) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new RangeError(`Not a month: ${month}`)
  const returned = loans.filter((loan) => loan.returned?.startsWith(month))
  return {
    borrowed: loans.filter((loan) => loan.borrowed.startsWith(month)).length,
    returned: returned.length,
    lateFees: returned.reduce((sum, loan) => sum + lateFee(loan, holidays), 0),
  }
}
