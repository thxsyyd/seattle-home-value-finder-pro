import { useOutletContext, useParams } from 'react-router'
import { NumberField } from '../components/NumberField'
import { SearchLink } from '../components/SearchLink'
import { useHome } from '../data/useHome'
import { useT } from '../i18n'
import { DEFAULT_LOAN } from '../lib/finance'
import { money } from '../lib/format'
import { factorFor } from '../lib/priceIndex'
import { roi } from '../lib/roi'
import { seedRent } from '../lib/roiParams'
import { useFocusOnMount } from '../lib/useFocusOnMount'
import { useRoiParams } from '../state/useRoiParams'
import type { ExploreContext } from './Explore'

const pct = (n: number, digits = 2) => (Number.isFinite(n) ? `${n.toFixed(digits)}%` : '—')
const ratio = (n: number) => (Number.isFinite(n) ? n.toFixed(2) : '—')

/**
 * Rental-return drill-down for one home: `/home/:id/roi`.
 *
 * A child route of the home panel, so the map and the filters above it never remount. Every number
 * on screen comes from one call to `roi()`, which is pure -- no request, no clock -- so editing an
 * assumption repaints the panel within a frame instead of waiting on the network.
 */
export function HomeRoi() {
  const { id } = useParams()
  const t = useT()
  const { index, priceOf } = useOutletContext<ExploreContext>()
  const home = useHome(id, index)
  const h = home.data
  const pi = index?.priceIndex
  const heading = useFocusOnMount<HTMLHeadingElement>(h?.key)
  const [s, setS] = useRoiParams(pi?.mortgageRate.pct)

  if (home.status === 'loading') return <p className="panel-pad">{t('loading')}</p>
  if (!h) return <p className="panel-pad">{t('home.notFound')}</p>

  // The same price the rest of the panel shows: as sold, or restated to today's dollars.
  const base = priceOf(h)
  const price = Math.round(base === h.price && pi ? h.price * factorFor(h, 'metro', pi).factor : base)
  const seeded = seedRent(price)
  const rent = s.rent ?? seeded
  const set = (k: keyof typeof s) => (n: number) => setS({ [k]: n })

  const ok = [price, rent, s.downPct, s.ratePct, s.years].every(Number.isFinite) && price > 0 && s.years > 0
  const r = ok
    ? roi({
        price,
        monthlyRent: rent,
        loan: { downPct: s.downPct, ratePct: s.ratePct, years: s.years, taxPct: DEFAULT_LOAN.taxPct, insPct: DEFAULT_LOAN.insPct, hoaMonthly: DEFAULT_LOAN.hoaMonthly },
        vacancyPct: s.vacancyPct,
        maintenancePct: s.maintenancePct,
        capexPct: s.capexPct,
        managementPct: s.managementPct,
        closingPct: s.closingPct,
      })
    : null

  return (
    <div className="panel-pad detail">
      <SearchLink to={`/home/${h.key}`} className="backlink">{t('roi.back')}</SearchLink>
      <h1 ref={heading} tabIndex={-1}>{t('roi.title')}</h1>
      <p className="hint">{t('roi.sub', { price: money(price) })}</p>

      <h2 className="grp">{t('roi.g.inputs')}</h2>
      <div className="calc">
        <div className="fields">
          <NumberField label={t('roi.rent')} value={rent} onChange={set('rent')} step={50} suffix="$" />
          <NumberField label={t('calc.down')} value={s.downPct} onChange={set('downPct')} suffix="%" />
          <NumberField label={t('calc.rate')} value={s.ratePct} onChange={set('ratePct')} step={0.125} suffix="%" />
          <NumberField label={t('calc.term')} value={s.years} onChange={set('years')} suffix={t('calc.years')} />
        </div>
        {s.rent === undefined && <p className="hint">{t('roi.rentSeed', { rent: money(seeded) })}</p>}
      </div>

      {r && (
        <div aria-live="polite">
          <p className="calc-total">
            {money(r.monthlyCashFlow)}
            <span> {t('roi.cashFlowPerMonth')}</span>
          </p>

          <h2 className="grp">{t('roi.g.returns')}</h2>
          <dl>
            <dt>{t('roi.capRate')}</dt><dd>{pct(r.capRatePct)}</dd>
            <dt>{t('roi.coc')}</dt><dd>{pct(r.cashOnCashPct)}</dd>
            <dt>{t('roi.dscr')}</dt><dd>{ratio(r.dscr)}</dd>
            <dt>{t('roi.breakEven')}</dt><dd>{Number.isFinite(r.breakEvenRent) ? money(r.breakEvenRent) : t('roi.never')}</dd>
            <dt>{t('roi.grossYield')}</dt><dd>{pct(r.grossYieldPct)}</dd>
            <dt>{t('roi.grm')}</dt><dd>{ratio(r.grossRentMultiplier)}</dd>
            <dt>{t('roi.onePct')}</dt><dd>{t(r.meetsOnePercentRule ? 'yes' : 'no')}</dd>
          </dl>

          <h2 className="grp">{t('roi.g.year')}</h2>
          <dl>
            <dt>{t('roi.grossRent')}</dt><dd>{money(r.grossAnnualRent)}</dd>
            <dt>{t('roi.vacancy')}</dt><dd>−{money(r.vacancyLoss)}</dd>
            <dt>{t('roi.egi')}</dt><dd>{money(r.effectiveGrossIncome)}</dd>
            <dt>{t('calc.taxRow')}</dt><dd>−{money(r.expenses.tax)}</dd>
            <dt>{t('calc.insRow')}</dt><dd>−{money(r.expenses.insurance)}</dd>
            <dt>{t('roi.maintRow')}</dt><dd>−{money(r.expenses.maintenance)}</dd>
            <dt>{t('roi.capexRow')}</dt><dd>−{money(r.expenses.capex)}</dd>
            <dt>{t('roi.mgmtRow')}</dt><dd>−{money(r.expenses.management)}</dd>
            <dt>{t('roi.noi')}</dt><dd>{money(r.noi)}</dd>
            <dt>{t('roi.debtService')}</dt><dd>−{money(r.debtService)}</dd>
            <dt>{t('roi.cashInvested')}</dt><dd>{money(r.cashInvested)}</dd>
          </dl>

          <h2 className="grp">{t('roi.g.assumptions')}</h2>
          <div className="calc">
            <div className="fields">
              <NumberField label={t('roi.vac')} value={s.vacancyPct} onChange={set('vacancyPct')} suffix="%" />
              <NumberField label={t('roi.maint')} value={s.maintenancePct} onChange={set('maintenancePct')} suffix="%" />
              <NumberField label={t('roi.capex')} value={s.capexPct} onChange={set('capexPct')} suffix="%" />
              <NumberField label={t('roi.mgmt')} value={s.managementPct} onChange={set('managementPct')} suffix="%" />
              <NumberField label={t('roi.close')} value={s.closingPct} onChange={set('closingPct')} suffix="%" />
            </div>
          </div>

          <details className="explain">
            <summary>{t('roi.how.q')}</summary>
            <p>{t('roi.how.noi')}</p>
            <p>{t('roi.how.capex')}</p>
          </details>
          <p className="hint">{t('roi.hint')}</p>
        </div>
      )}
    </div>
  )
}
