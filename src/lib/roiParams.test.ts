import { describe, expect, it } from 'vitest'
import { DEFAULT_LOAN } from './finance'
import { DEFAULT_ROI } from './roi'
import { applyRoi, parseRoi, roiDefaults, seedRent } from './roiParams'

const q = (s: string) => new URLSearchParams(s)

describe('parseRoi', () => {
  it('falls back to the defaults when the query is empty', () => {
    expect(parseRoi(q(''))).toEqual(roiDefaults())
  })

  it('leaves rent undefined when it is absent, so the panel can seed it from the price', () => {
    expect(parseRoi(q('down=10')).rent).toBeUndefined()
  })

  it('reads every key', () => {
    expect(parseRoi(q('rent=3000&down=25&rate=7&term=15&vac=4&maint=6&capex=4&mgmt=10&close=2'))).toEqual({
      rent: 3000,
      downPct: 25,
      ratePct: 7,
      years: 15,
      vacancyPct: 4,
      maintenancePct: 6,
      capexPct: 4,
      managementPct: 10,
      closingPct: 2,
    })
  })

  it('ignores junk and negatives rather than producing NaN', () => {
    const s = parseRoi(q('rent=abc&down=-5&rate=&vac=oops'))
    expect(s.rent).toBeUndefined()
    expect(s.downPct).toBe(DEFAULT_LOAN.downPct)
    expect(s.ratePct).toBe(DEFAULT_LOAN.ratePct)
    expect(s.vacancyPct).toBe(DEFAULT_ROI.vacancyPct)
  })

  it('takes the live mortgage rate as the default when the URL does not set one', () => {
    expect(parseRoi(q(''), 6.1).ratePct).toBe(6.1)
    expect(parseRoi(q('rate=7'), 6.1).ratePct).toBe(7)
  })

  it('refuses a zero loan term, which would divide by zero downstream', () => {
    expect(parseRoi(q('term=0')).years).toBe(DEFAULT_LOAN.years)
  })
})

describe('applyRoi', () => {
  it('writes nothing when every value is a default, so a plain link stays clean', () => {
    expect(applyRoi(q(''), roiDefaults()).toString()).toBe('')
  })

  it('writes only what differs from the default', () => {
    const s = { ...roiDefaults(), rent: 2800, downPct: 10 }
    expect(applyRoi(q(''), s).toString()).toBe('rent=2800&down=10')
  })

  it('keeps the map filters and the language untouched', () => {
    const out = applyRoi(q('maxp=800000&sort=price&lang=zh'), { ...roiDefaults(), rent: 2500 })
    expect(out.get('maxp')).toBe('800000')
    expect(out.get('sort')).toBe('price')
    expect(out.get('lang')).toBe('zh')
    expect(out.get('rent')).toBe('2500')
  })

  it('clears a key once it goes back to its default', () => {
    const out = applyRoi(q('down=10&rent=2500'), { ...roiDefaults(), rent: 2500 })
    expect(out.has('down')).toBe(false)
    expect(out.get('rent')).toBe('2500')
  })

  it('round-trips, which is what makes a drill-down link reproduce the panel', () => {
    const s = { ...roiDefaults(), rent: 3100, downPct: 15, ratePct: 6.875, vacancyPct: 7 }
    expect(parseRoi(applyRoi(q(''), s))).toEqual(s)
  })
})

describe('seedRent', () => {
  it('is 0.5% of the price, rounded to the nearest $50', () => {
    expect(seedRent(600_000)).toBe(3000)
    expect(seedRent(545_000)).toBe(2750) // 2725 rounds up
    expect(seedRent(544_000)).toBe(2700) // 2720 rounds down
  })
})
