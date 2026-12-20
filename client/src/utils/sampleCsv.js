import Papa from 'papaparse'

// Generated only when the user explicitly requests the download.
export function downloadSample() {
  const first = ['Priya', 'Alex', 'Lina', 'Daniel', 'Nora', 'Ben', 'Asha', 'Tom', 'Maya', 'Lee']
  const last = ['Fox', 'Patel', 'Park', 'Shah', 'Miller', 'Khan', 'Singh', 'Roy', 'Green', 'Li']
  const customers = Array.from({ length: 100 }, (_, i) => {
    const id = String(i + 1).padStart(5, '0')
    return [
      id, `${first[i % 10]} ${last[Math.floor(i / 10)]}`,
      i % 17 === 4 ? 'invalid-email' : `customer${id}@example.com`,
      i % 9 === 1 ? '' : 20 + i % 46,
      i % 4 === 2 ? 'unknown' : (25 + i * 1.25).toFixed(2),
      i % 2 === 0 ? 'yes' : 'no',
      i % 6 === 3 ? '' : `2025-${String(i % 12 + 1).padStart(2, '0')}-15`,
    ]
  })
  for (const i of [9, 38, 76]) customers[i] = customers[i - 1]
  const csv = Papa.unparse([['Customer ID', 'Name', 'Email', 'Age', 'Spend', 'Active', 'Joined'], ...customers])
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  link.download = 'dataclean-customers.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
