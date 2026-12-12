import { describe, expect, it } from 'vitest'
import {
  DEFAULT_OWN_EXTRAS,
  DEFAULT_RENT_EXTRAS,
  DEFAULT_UTILITIES,
  NOTHING_INCLUDED,
  ownCost,
  rentCost,
  type OwnCostInputs,
  type RentCostInputs,
} from './cost'
import { DEFAULT_LOAN } from './finance'

/** An 800 sq ft flat advertised at $2,200, nothing included, with a parking space and a cat. */
const rent: RentCostInputs = {
  ...DEFAULT_RENT_EXTRAS,
  advertisedRent: 2_200,
  sqft: 800,
  included: NOTHING_INCLUDED,
  rates: DEFAULT_UTILITIES,
  parkingMonthly: 150,
  petRentMonthly: 40,
}

const ALL_INCLUDED = { electricity: true, waterSewerTrash: true, gas: true, internet: true }

describe('rentCost', () => {
  it('adds up what the advertised rent leaves out', () => {
    const c = rentCost(rent)
    expect(c.monthly.rent).toBe(2_200)
    expect(c.monthly.electricity).toBeCloseTo(72, 6) // 800 sq ft at $0.09
    expect(c.monthly.waterSewerTrash).toBeCloseTo(56, 6)
    expect(c.monthly.gas).toBeCloseTo(40, 6)
    expect(c.monthly.internet).toBe(65)
    expect(c.monthly.parking).toBe(150)
    expect(c.monthly.petRent).toBe(40)
    expect(c.monthly.insurance).toBe(15)
    expect(c.monthly.total).toBeCloseTo(2_638, 6)
    // The headline figure understates the month by a fifth.
    expect(c.hiddenPct).toBeCloseTo(19.91, 2)
  })

  it('zeroes each utility the landlord covers', () => {
    const c = rentCost({ ...rent, included: ALL_INCLUDED })
    expect(c.monthly.electricity).toBe(0)
    expect(c.monthly.waterSewerTrash).toBe(0)
    expect(c.monthly.gas).toBe(0)
    expect(c.monthly.internet).toBe(0)
    // Parking, the cat and insurance survive, because the rent never covered them.
    expect(c.monthly.total).toBeCloseTo(2_200 + 150 + 40 + 15, 6)
  })

  it('totals the lump sum due before the keys change hands', () => {
    const c = rentCost(rent)
    expect(c.moveIn.deposit).toBe(2_200) // one month
    expect(c.moveIn.firstMonth).toBe(2_200)
    expect(c.moveIn.lastMonth).toBe(0)
    expect(c.moveIn.applicationFee).toBe(50)
    expect(c.moveIn.total).toBe(4_450)

    const worse = rentCost({ ...rent, depositMonths: 2, lastMonthUpFront: true, brokerFeeMonths: 1 })
    expect(worse.moveIn.total).toBe(2_200 * 2 + 2_200 + 2_200 + 50 + 2_200)
  })

  it('scales metered utilities with floor area, but only when they are not included', () => {
    const small = rentCost({ ...rent, sqft: 800 })
    const big = rentCost({ ...rent, sqft: 1_600 })
    expect(big.monthly.electricity).toBeCloseTo(small.monthly.electricity * 2, 6)
    // Internet is per household, so it does not double.
    expect(big.monthly.internet).toBe(small.monthly.internet)

    const smallIncl = rentCost({ ...rent, sqft: 800, included: ALL_INCLUDED })
    const bigIncl = rentCost({ ...rent, sqft: 1_600, included: ALL_INCLUDED })
    expect(bigIncl.monthly.total).toBe(smallIncl.monthly.total)
  })

  it('reports no hidden share when there is no rent to compare against', () => {
    expect(rentCost({ ...rent, advertisedRent: 0 }).hiddenPct).toBe(0)
  })
})

/** A $500k, 2,000 sq ft house on the default loan. */
const own: OwnCostInputs = {
  ...DEFAULT_OWN_EXTRAS,
  price: 500_000,
  sqft: 2_000,
  loan: { ...DEFAULT_LOAN },
  rates: DEFAULT_UTILITIES,
}

describe('ownCost', () => {
  it('shows how far the real month sits above the mortgage payment', () => {
    const c = ownCost(own)
    expect(c.monthly.tax).toBe(375) // 0.9% of price a year
    expect(c.monthly.insurance).toBeCloseTo(145.833, 3)
    expect(c.monthly.mortgageInsurance).toBe(0) // 20% down
    expect(c.monthly.utilities).toBeCloseTo(2_000 * 0.21 + 65, 6)
    expect(c.monthly.maintenance).toBeCloseTo(500_000 / 100 / 12, 6)
    expect(c.monthly.total).toBeGreaterThan(c.monthly.principalAndInterest)
    // A mortgage calculator shows about two thirds of the true figure.
    expect(c.hiddenPct).toBeGreaterThan(50)
    expect(c.monthly.total).toBeCloseTo(3_950.8, 0)
  })

  it('an owner pays for every utility, included or not', () => {
    // There is no landlord to cover anything, so area drives the bill with nothing to switch off.
    const big = ownCost({ ...own, sqft: 4_000 })
    expect(big.monthly.utilities).toBeCloseTo(4_000 * 0.21 + 65, 6)
  })

  it('totals the cash needed at closing', () => {
    const c = ownCost(own)
    expect(c.upFront.downPayment).toBe(100_000)
    expect(c.upFront.closingCosts).toBe(15_000)
    expect(c.upFront.total).toBe(115_000)
  })

  it('a smaller down payment adds mortgage insurance and raises the month', () => {
    const low = ownCost({ ...own, loan: { ...own.loan, downPct: 10 } })
    expect(low.monthly.mortgageInsurance).toBeGreaterThan(0)
    expect(low.monthly.total).toBeGreaterThan(ownCost(own).monthly.total)
    expect(low.upFront.total).toBeLessThan(ownCost(own).upFront.total)
  })
})
