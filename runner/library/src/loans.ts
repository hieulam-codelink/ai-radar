export type Loan = {
  id: number
  member: number
  title: string
  borrowed: string
  due: string
  returned: string | null
}

export const isOut = (loan: Loan) => loan.returned === null
