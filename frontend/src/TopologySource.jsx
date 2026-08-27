import { useRef } from 'react'

const SCALES = ['small', 'medium', 'large']

export default function TopologySource({
  scale,
  onScaleChange,
  onUpload,
  onReset,
  source,
  busy,
  error,
  onExport,
  exporting,
}) {
  const inputRef = useRef(null)

  const handleFile = (event) => {
    const file = event.target.files?.[0]
    if (file) onUpload(file)
    // Clear the input so re-picking the same file fires change again.
    event.target.value = ''
  }

  const imported = source.kind === 'upload'

  return (
    <div className="flex flex-wrap items-center gap-2">
      {imported ? (
        <span className="flex items-center gap-2 rounded border border-indigo-300 bg-indigo-50 px-2.5 py-1 text-sm text-indigo-900">
          <span className="font-medium">{source.name}</span>
          <span className="text-xs text-indigo-700">
            {source.nodeCount} hosts{source.inferred ? ' · zones inferred' : ''}
          </span>
          <button
            type="button"
            onClick={onReset}
            className="ml-1 rounded px-1 text-indigo-700 hover:bg-indigo-100"
            title="Back to the synthetic demo topology"
          >
            ✕
          </button>
        </span>
      ) : (
        <>
          <label htmlFor="scale" className="text-sm text-gray-600">
            Topology
          </label>
          <select
            id="scale"
            value={scale}
            onChange={(event) => onScaleChange(event.target.value)}
            disabled={busy}
            className="rounded border border-gray-300 bg-white px-2 py-1 text-sm disabled:opacity-50"
          >
            {SCALES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </>
      )}

      <input
        ref={inputRef}
        type="file"
        accept=".xml,.json,application/xml,text/xml,application/json"
        onChange={handleFile}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="rounded border border-gray-300 bg-white px-2.5 py-1 text-sm hover:bg-gray-50 disabled:opacity-50"
      >
        {busy ? 'Loading…' : 'Upload scan'}
      </button>

      <button
        type="button"
        onClick={onExport}
        disabled={busy || exporting}
        className="rounded border border-gray-300 bg-white px-2.5 py-1 text-sm hover:bg-gray-50 disabled:opacity-50"
      >
        {exporting ? 'Building…' : 'Export PDF'}
      </button>

      {error && (
        <p className="w-full text-sm text-red-700 lg:w-auto lg:basis-full">{error}</p>
      )}
    </div>
  )
}
