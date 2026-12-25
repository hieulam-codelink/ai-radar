import { lateDays } from './fees.ts'
import { isOut, type Loan } from './loans.ts'

/** Books that are still out after their due date, most overdue first. */
export const overdue = (loans: Loan[], today: string, holidays: string[]) =>
  loans
    .filter((loan) => isOut(loan) && loan.due < today)
    .map((loan) => ({ id: loan.id, title: loan.title, daysLate: lateDays(loan.due, today, holidays) - 1 }))
    .sort((a, b) => b.daysLate - a.daysLate)
