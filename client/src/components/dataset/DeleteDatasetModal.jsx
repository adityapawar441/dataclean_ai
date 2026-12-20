import { useState } from 'react'
import toast from 'react-hot-toast'
import ConfirmDialog from '../common/ConfirmDialog'
import { deleteDataset } from '../../services/datasets'
import { errorMessage } from '../../services/auth'

export default function DeleteDatasetModal({ item, close, deleted }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function confirm() {
    setBusy(true)
    setError('')
    try {
      await deleteDataset(item._id)
      toast.success('Dataset deleted')
      deleted()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }
  return (
    <ConfirmDialog title="Delete dataset?" confirm={busy ? 'Deleting…' : 'Delete Dataset'}
      onConfirm={confirm} onClose={close} busy={busy}>
      This will permanently delete <strong className="wrap-anywhere">{item.originalName}</strong>, its CSV, draft, analysis runs and any reports using it. Other saved versions remain available.
      This action cannot be undone.
      {error && <span role="alert" className="mt-2 block text-error">{error}</span>}
    </ConfirmDialog>
  )
}
