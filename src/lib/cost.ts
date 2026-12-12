import { breakdown, type LoanInputs } from './finance'

/**
 * What a home actually costs each month, and what it costs to get the keys.
 *
 * A listing quotes one number. Renting adds utilities the landlord does not cover, parking, pet
 * rent, an amenity fee and insurance; buying adds tax, insurance, mortgage insurance, dues,
 * utilities and repairs on top of the payment a mortgage calculator shows. Both also want a lump
 * sum before you move in, which for someone arriving in a new city is often the binding
 * constraint rather than the monthly figure.
 *
 * Pure functions, as in ./roi: no network, no clock.
 */

/** Which utilities the rent already covers. */
export interface UtilitiesIncluded {
  electricity: boolean
  waterSewerTrash: boolean
  gas: boolean
  internet: boolean
}

export const NOTHING_INCLUDED: UtilitiesIncluded = {
  electricity: false,
  waterSewerTrash: false,
  gas: false,
  internet: false,
}

/**
 * Monthly utility estimates.
 *
 * TODO: the three per-square-foot figures are placeholders and still need calibrating against the
 * published Seattle City Light and Seattle Public Utilities residential rate schedules. Until then
 * treat them as assumptions, and say so wherever they are shown.
 */
export interface UtilityRates {
  electricityPerSqft: number
  waterSewerTrashPerSqft: number
  gasPerSqft: number
  /** Internet is priced per household, not per square foot. */
  internetFlat: number
}

export const DEFAULT_UTILITIES: UtilityRates = {
  electricityPerSqft: 0.09,
  waterSewerTrashPerSqft: 0.07,
  gasPerSqft: 0.05,
  internetFlat: 65,
}

export interface RentCostInputs {
  /** The rent as advertised. */
  advertisedRent: number
  sqft: number
  included: UtilitiesIncluded
  rates: UtilityRates
  /** Recurring extras a headline rent leaves out. */
  parkingMonthly: number
  petRentMonthly: number
  amenityFeeMonthly: number
  rentersInsuranceMonthly: number
  /** Paid once, before the keys change hands. */
  depositMonths: number
  lastMonthUpFront: boolean
  applicationFee: number
  brokerFeeMonths: number
}

/** Seattle-typical starting points. Every one of them is editable. */
export const DEFAULT_RENT_EXTRAS = {
  parkingMonthly: 0,
  petRentMonthly: 0,
  amenityFeeMonthly: 0,
  rentersInsuranceMonthly: 15,
  depositMonths: 1,
  lastMonthUpFront: false,
  applicationFee: 50,
  brokerFeeMonths: 0,
}

export interface RentCost {
  monthly: {
    rent: number
    electricity: number
    waterSewerTrash: number
    gas: number
    internet: number
    parking: number
    petRent: number
    amenityFee: number
    insurance: number
    total: number
  }
  moveIn: {
    deposit: number
    firstMonth: number
    lastMonth: number
    applicationFee: number
    brokerFee: number
    total: number
  }
  /** How far the real monthly cost sits above the advertised rent, as a %. */
  hiddenPct: number
}

export function rentCost(i: RentCostInputs): RentCost {
  const r = i.rates
  const monthly = {
    rent: i.advertisedRent,
    electricity: i.included.electricity ? 0 : i.sqft * r.electricityPerSqft,
    waterSewerTrash: i.included.waterSewerTrash ? 0 : i.sqft * r.waterSewerTrashPerSqft,
    gas: i.included.gas ? 0 : i.sqft * r.gasPerSqft,
    internet: i.included.internet ? 0 : r.internetFlat,
    parking: i.parkingMonthly,
    petRent: i.petRentMonthly,
    amenityFee: i.amenityFeeMonthly,
    insurance: i.rentersInsuranceMonthly,
    total: 0,
  }
  monthly.total =
    monthly.rent +
    monthly.electricity +
    monthly.waterSewerTrash +
    monthly.gas +
    monthly.internet +
    monthly.parking +
    monthly.petRent +
    monthly.amenityFee +
    monthly.insurance

  const moveIn = {
    deposit: i.advertisedRent * i.depositMonths,
    firstMonth: i.advertisedRent,
    lastMonth: i.lastMonthUpFront ? i.advertisedRent : 0,
    applicationFee: i.applicationFee,
    brokerFee: i.advertisedRent * i.brokerFeeMonths,
    total: 0,
  }
  moveIn.total = moveIn.deposit + moveIn.firstMonth + moveIn.lastMonth + moveIn.applicationFee + moveIn.brokerFee

  return {
    monthly,
    moveIn,
    hiddenPct: i.advertisedRent > 0 ? (monthly.total / i.advertisedRent - 1) * 100 : 0,
  }
}

export interface OwnCostInputs {
  price: number
  sqft: number
  loan: Omit<LoanInputs, 'price'>
  rates: UtilityRates
  /** Repairs set aside each year, as a % of price. One percent is the usual rule of thumb. */
  maintenancePctPerYear: number
  /** One-off costs at closing, as a % of price. */
  closingPct: number
}

export const DEFAULT_OWN_EXTRAS = { maintenancePctPerYear: 1, closingPct: 3 }

export interface OwnCost {
  monthly: {
    principalAndInterest: number
    tax: number
    insurance: number
    mortgageInsurance: number
    hoa: number
    utilities: number
    maintenance: number
    total: number
  }
  upFront: {
    downPayment: number
    closingCosts: number
    total: number
  }
  /** How far the real monthly cost sits above the principal-and-interest figure, as a %. */
  hiddenPct: number
}

export function ownCost(i: OwnCostInputs): OwnCost {
  const b = breakdown({ ...i.loan, price: i.price })
  const r = i.rates
  const monthly = {
    principalAndInterest: b.pi,
    tax: b.tax,
    insurance: b.ins,
    mortgageInsurance: b.pmi,
    hoa: b.hoa,
    // An owner pays for everything; nothing is ever "included".
    utilities: i.sqft * (r.electricityPerSqft + r.waterSewerTrashPerSqft + r.gasPerSqft) + r.internetFlat,
    maintenance: (i.price * (i.maintenancePctPerYear / 100)) / 12,
    total: 0,
  }
  monthly.total =
    monthly.principalAndInterest +
    monthly.tax +
    monthly.insurance +
    monthly.mortgageInsurance +
    monthly.hoa +
    monthly.utilities +
    monthly.maintenance

  const downPayment = i.price * (i.loan.downPct / 100)
  const closingCosts = i.price * (i.closingPct / 100)

  return {
    monthly,
    upFront: { downPayment, closingCosts, total: downPayment + closingCosts },
    hiddenPct: monthly.principalAndInterest > 0 ? (monthly.total / monthly.principalAndInterest - 1) * 100 : 0,
  }
}
