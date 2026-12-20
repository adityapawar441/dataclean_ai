import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Files, Upload } from 'lucide-react'
import PageHeader from '../components/common/PageHeader'
import { SectionResult } from '../components/dashboard/DashboardSkeleton'
import DatasetFilters from '../components/dataset/DatasetFilters'
import DatasetTable from '../components/dataset/DatasetTable'
import TablePagination from '../components/dataset/TablePagination'
import DeleteDatasetModal from '../components/dataset/DeleteDatasetModal'
import { useResource } from '../hooks/useDashboardSection'
import { getDatasets } from '../services/datasets'

const pollDelay = data => data.items.some(item => item.status === 'processing') ? 2500 : 0

export default function DatasetsPage({ analysis = false, cleaning = false }) {
  const [filters, setFilters] = useState({ page: 1, sort: 'uploadedAt', order: 'desc', search: '' })
  const [selected, setSelected] = useState(null)
  const [refresh, setRefresh] = useState(0)
  const update = useCallback(changes => setFilters(current => {
    const next = { ...current, ...changes }
    if (!next.status) delete next.status
    return next
  }), [])
  const resource = useResource(getDatasets, '', filters, refresh, pollDelay)
  function deleted() {
    setSelected(null)
    if (resource.data?.items.length === 1 && filters.page > 1) update({ page: filters.page - 1 })
    setRefresh(value => value + 1)
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {cleaning ? <PageHeader title="Data Cleaning">Select a dataset to edit a working copy or resume your draft.</PageHeader>
          : analysis ? <PageHeader title="Data Analysis">Choose a dataset to check every row or review the latest findings.</PageHeader>
          : <PageHeader title="My Datasets">Browse and manage your uploaded CSV files.</PageHeader>}
        <Link className="action" to="/upload"><Upload size={17} />Upload Dataset</Link>
      </div>
      <section className="panel space-y-5 p-4 sm:p-6">
        <DatasetFilters filters={filters} update={update} />
        <SectionResult label="datasets" resource={resource}>{data => data.items.length ? <>
          <DatasetTable items={data.items} cleaning={cleaning} remove={analysis || cleaning ? null : setSelected} />
          <TablePagination data={data} update={update} noun={data.total === 1 ? 'dataset' : 'datasets'} />
        </> : <div className="space-y-3 py-14 text-center">
          <Files className="mx-auto text-accent" size={36} />
          <h2 className="panel-title">{filters.search || filters.status ? 'No matching datasets' : 'No datasets yet'}</h2>
          <p className="muted text-sm">{filters.search || filters.status ? 'Try another name or status.' : 'Upload a CSV to preview its rows and columns.'}</p>
        </div>}</SectionResult>
      </section>
      {selected && <DeleteDatasetModal item={selected} close={() => setSelected(null)} deleted={deleted} />}
    </div>
  )
}
