// Bound the work done in the tab before allocating a buffer or building the error list.
export async function readCsv(file) {
  if (file.size > 1024 * 1024) {
    return { error: 'This file is too large. Choose a synthetic CSV of 1 MiB or less.' }
  }
  return { bytes: await file.arrayBuffer() }
}

export function errorPreview(errors) {
  const limit = 50
  return {
    issues: errors.slice(0, limit),
    summary: errors.length > limit ? `Showing the first ${limit} of ${errors.length} errors.` : '',
  }
}
