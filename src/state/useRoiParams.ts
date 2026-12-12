import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { applyRoi, parseRoi, type RoiState } from '../lib/roiParams'

/**
 * The rental-return drill-down reads and writes its state through the URL, exactly as the map
 * filters do. Edits `replace` so holding an arrow key on a number input doesn't bury the back
 * button under a hundred history entries.
 */
export function useRoiParams(ratePct?: number): [RoiState, (patch: Partial<RoiState>) => void] {
  const [params, setParams] = useSearchParams()
  const key = params.toString()
  const state = useMemo(() => parseRoi(new URLSearchParams(key), ratePct), [key, ratePct])
  const update = useCallback(
    (patch: Partial<RoiState>) => {
      setParams((prev) => applyRoi(prev, { ...parseRoi(prev, ratePct), ...patch }, ratePct), { replace: true })
    },
    [setParams, ratePct],
  )
  return [state, update]
}
