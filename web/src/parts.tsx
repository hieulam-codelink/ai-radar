import type { ReactNode } from 'react'

/** One row: heading on the left, content on the right. Rows inside a group are numbered. */
export const Row = ({ n, title, wide, children }: { n?: string; title: string; wide?: boolean; children: ReactNode }) => {
  const Heading = n ? 'h3' : 'h2'
  return (
    <section className={wide ? 'row wide' : 'row'}>
      <Heading>{n && <span>{n}</span>}{title}</Heading>
      <div className="body">{children}</div>
    </section>
  )
}

export const Group = ({ title, goal, children }: { title: string; goal: string; children: ReactNode }) => (
  <section className="task">
    <div className="task-head">
      <h2>{title}</h2>
      <p>{goal}</p>
    </div>
    {children}
  </section>
)

export const Terms = ({ items }: { items: string[][] }) => (
  <dl>{items.map(([name, meaning]) => <div key={name}><dt>{name}</dt><dd>{meaning}</dd></div>)}</dl>
)

export const List = ({ items }: { items: string[] }) => <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>

/** A table whose first column is the row heading. */
export const Table = ({ label, columns, rows }: { label: string; columns: string[]; rows: string[][] }) => (
  <div className="scroll" role="region" aria-label={label} tabIndex={0}>
    <table>
      <thead><tr>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>
        {rows.map(([head, ...cells]) => (
          <tr key={head}><th scope="row">{head}</th>{cells.map((cell, i) => <td key={i}>{cell}</td>)}</tr>
        ))}
      </tbody>
    </table>
  </div>
)
