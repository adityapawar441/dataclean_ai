export const number = value => value.toLocaleString('en-US')
export const score = value => value == null ? 'N/A' : value.toLocaleString('en-US', { maximumFractionDigits: 2 }) + '%'
export const share = (part, total) => total ? (part / total) * 100 : 0

export const bands = [
  { key: 'excellent', label: 'Excellent', min: 90, range: '90–100%', color: '#16a34a', badge: 'bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-300' },
  { key: 'good', label: 'Good', min: 75, range: '75–89.99%', color: '#2563eb', badge: 'bg-active text-accent' },
  { key: 'fair', label: 'Fair', min: 50, range: '50–74.99%', color: '#f59e0b', badge: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
  { key: 'poor', label: 'Poor', min: 0, range: 'Below 50%', color: '#ef4444', badge: 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-300' },
]

export function fileSize(bytes) {
  if (bytes < 1024) return bytes + ' B'
  const unit = Math.min(Math.floor(Math.log2(bytes) / 10), 4)
  return (bytes / 1024 ** unit).toFixed(1) + ' ' + ['B', 'KB', 'MB', 'GB', 'TB'][unit]
}
