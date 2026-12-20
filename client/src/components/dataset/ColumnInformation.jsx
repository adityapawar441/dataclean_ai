import { ColumnTypeBadge } from './CSVPreviewTable'

export default function ColumnInformation({ item }) {
  return (
    <>
      <p className="muted text-sm">Based on up to the first 1,000 rows. Confidence shows the most common type’s share of non-empty values. Below 80% the column is Mixed. Empty means no values were found in the sample.</p>
      <div className="table-frame" tabIndex={0} role="region" aria-label="Column information">
        <table className="w-full text-left">
          <thead><tr>{['Position', 'Column name', 'Type', 'Sample values', 'Confidence'].map(label =>
            <th key={label} scope="col" className="whitespace-nowrap">{label}</th>)}</tr></thead>
          <tbody>{item.columnNames.map((name, i) => {
            const { type, samples, confidence } = item.columnTypes[i]
            return <tr key={i}>
              <td>{i + 1}</td>
              <td className="min-w-36 font-semibold wrap-anywhere">{name}</td>
              <td><ColumnTypeBadge type={type} /></td>
              <td className="min-w-52 wrap-anywhere whitespace-pre-wrap">{samples.join(' · ') || '—'}</td>
              <td>{confidence}%</td>
            </tr>
          })}</tbody>
        </table>
      </div>
    </>
  )
}
