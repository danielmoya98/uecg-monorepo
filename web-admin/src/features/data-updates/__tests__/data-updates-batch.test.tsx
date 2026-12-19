import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { BatchSelection } from '@/shared/hooks'
import { ConfirmDialogHost } from '@/shared/ui'
import { DataUpdatesService } from '../api/data-updates.service'
import { DataUpdatesBatchBar } from '../components/data-updates-batch-bar'
import { diffSignature } from '../lib/reviewed-requests'
import type { DataUpdateDiff, DataUpdateRequest } from '../types/data-updates.types'

const diff = (id: string, to: string) =>
  ({ id, canApprove: true, blockedReason: null, sections: [{ key: 'a', title: 'A', changes: [{ key: 'x', label: 'X', from: null, to }] }], guardians: [] }) as unknown as DataUpdateDiff

beforeEach(() => vi.restoreAllMocks())

it('aprueba solo lo revisado que no cambió desde entonces', async () => {
  const items = ['ok', 'cambio', 'sinver'].map((id) => ({ id, createdAt: '', enrollmentId: `e-${id}` })) as DataUpdateRequest[]
  const reviewed = new Map([['ok', diffSignature(diff('ok', '1'))], ['cambio', diffSignature(diff('cambio', '1'))]])
  vi.spyOn(DataUpdatesService, 'getDiff').mockImplementation(async (id) => diff(id, id === 'cambio' ? '2' : '1'))
  const approve = vi.spyOn(DataUpdatesService, 'approve').mockResolvedValue({})
  const deselect = vi.fn()
  const selection = { selectedItems: items, selectedCount: 3, hiddenCount: 0, clearSelection: vi.fn(), deselect }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DataUpdatesBatchBar selection={selection as unknown as BatchSelection<DataUpdateRequest>} reviewed={reviewed} canApprove canMarkFolder={false} />
      <ConfirmDialogHost />
    </QueryClientProvider>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Aprobar revisadas (2)' }))
  expect(await screen.findByText('1 sin revisar queda pendiente.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Aprobar' }))
  await waitFor(() => expect(deselect).toHaveBeenCalledWith(['ok']))
  expect(approve.mock.calls).toEqual([['ok']])
})
