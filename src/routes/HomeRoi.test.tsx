import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Home } from '../data/types'
import { roi } from '../lib/roi'
import { money } from '../lib/format'

const HOME: Home = {
  key: '98103-1', zip: '98103', date: '2015-04-01', price: 600_000, pred: 640_000, predLin: 630_000, dev: -0.0625,
  beds: 3, baths: 2, sqft: 1800, lot: 4000, floors: 2, waterfront: 0, view: 0, condition: 3, grade: 8,
  yearBuilt: 1950, yearReno: 0, lat: 47.66, lon: -122.34, sim: [],
}

// The panel's only data dependency. Stubbing it keeps this test about the route and the rendering.
vi.mock('../data/useHome', () => ({
  useHome: () => ({ status: 'ready', data: HOME }),
  useSimilar: () => ({ status: 'ready', data: [] }),
}))

const { HomeRoi } = await import('./HomeRoi')

const ctx = { index: undefined, priceOf: (h: Home) => h.price }

// This project does not run Vitest with globals, so Testing Library's auto-cleanup is not wired up.
afterEach(cleanup)

/** Labels carry a unit suffix ("$", "%"), so match on the leading text rather than the whole string. */
const field = (label: string) => screen.getByLabelText(new RegExp(label)) as HTMLInputElement

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/home/:id" element={<Outlet context={ctx} />}>
          <Route path="roi" element={<HomeRoi />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('the rental-return drill-down', () => {
  it('renders at /home/:id/roi as a child route', () => {
    renderAt('/home/98103-1/roi')
    expect(screen.getByRole('heading', { level: 1, name: 'Rental return' })).toBeTruthy()
  })

  it('seeds a rent from the price and says that it is a guess', () => {
    renderAt('/home/98103-1/roi')
    // 0.5% of $600,000
    expect(field('Monthly rent').value).toBe('3000')
    expect(screen.getByText(/0\.5% of the price/)).toBeTruthy()
  })

  it('takes every assumption from the URL, which is what makes a drill-down link shareable', () => {
    renderAt('/home/98103-1/roi?rent=4200&down=10&rate=7&vac=8')
    expect(field('Monthly rent').value).toBe('4200')
    expect(field('Down payment').value).toBe('10')
    expect(field('Interest rate').value).toBe('7')
    expect(field('Vacancy').value).toBe('8')
    expect(screen.queryByText(/0\.5% of the price/)).toBeNull()
  })

  it('shows the same cash flow the pure function computes', () => {
    renderAt('/home/98103-1/roi?rent=4200&down=10&rate=7')
    const expected = roi({
      price: 600_000,
      monthlyRent: 4200,
      loan: { downPct: 10, ratePct: 7, years: 30, taxPct: 0.9, insPct: 0.35, hoaMonthly: 0 },
      vacancyPct: 5, maintenancePct: 8, capexPct: 5, managementPct: 8, closingPct: 3,
    })
    expect(screen.getByText(money(expected.monthlyCashFlow))).toBeTruthy()
    expect(screen.getByText(`${expected.capRatePct.toFixed(2)}%`)).toBeTruthy()
  })

  it('offers a way back to the home it drilled into', () => {
    renderAt('/home/98103-1/roi')
    expect(screen.getByRole('link', { name: 'Back to this home' }).getAttribute('href')).toBe('/home/98103-1')
  })
})
