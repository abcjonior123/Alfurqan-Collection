import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { useState } from 'react';
import {
  TUITION_PLANS,
  type CurrencyCode,
  type TuitionPlan,
} from '../data/academyData';
import { convertUsdToCurrency, findCurrencyOption } from '../data/worldCurrencies';
import { formatSimplePrice } from '../utils/currencyEngine';
import CurrencySelectorDropdown from './CurrencySelectorDropdown';

interface TuitionSectionProps {
  currency: CurrencyCode;
  onCurrencyChange: (currency: CurrencyCode) => void;
  onSelectPlanForTrial: (planName: string) => void;
  onExploreFeaturedTeachers?: () => void;
  detectedCountryName?: string;
  isManualCurrencyOverride?: boolean;
  plans?: TuitionPlan[];
  familyDiscountPercent?: number;
  embeddedInAccordion?: boolean;
}

type LessonDuration = 30 | 40 | 60;

const DURATION_MULTIPLIER: Record<LessonDuration, number> = {
  30: 1,
  40: 40 / 30,
  60: 2,
};

export default function TuitionSection({
  currency,
  onCurrencyChange,
  onSelectPlanForTrial,
  onExploreFeaturedTeachers,
  detectedCountryName,
  isManualCurrencyOverride = false,
  plans,
  familyDiscountPercent = 10,
  embeddedInAccordion = false,
}: TuitionSectionProps) {
  const [duration, setDuration] = useState<LessonDuration>(30);

  const curOpt = findCurrencyOption(currency);
  const activePlans = plans && plans.length > 0 ? plans : TUITION_PLANS;
  const startingUsd = Math.min(...activePlans.map((p) => p.baseMonthlyUsd30));
  const startingLocal = Math.round(convertUsdToCurrency(startingUsd, curOpt.code));

  const calculatePrice = (baseUsd30: number) => {
    const usdAdjusted = baseUsd30 * DURATION_MULTIPLIER[duration];
    const converted = convertUsdToCurrency(usdAdjusted, curOpt.code);
    return curOpt.ratePerUsd >= 5 ? Math.round(converted) : Math.round(converted);
  };

  return (
    <section
      id={embeddedInAccordion ? undefined : 'tuition'}
      className={
        embeddedInAccordion
          ? 'py-6 bg-[var(--background)]'
          : 'py-16 lg:py-24 bg-[var(--background)] border-b border-[var(--border)]'
      }
    >
      <div className={embeddedInAccordion ? '' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8'}>
        {/* Header + IP Auto Currency Dropdown & 30/40/60-min Duration Controls */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[var(--border)]">
          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-2">
              Affordable Monthly Fee Plans
            </p>
            <h2
              className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[var(--primary)]"
              style={{ textWrap: 'balance' }}
            >
              Flexible 1-on-1 Tuition Starting at{' '}
              <span className="tabular-nums">
                {formatSimplePrice(startingLocal, curOpt.code)}/Month
              </span>{' '}
              <span className="text-[var(--gold-heading)]">
                With {familyDiscountPercent}% Family Discount
              </span>
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
              Rates automatically adapt to your local region across the USA, UK, Canada, Singapore,
              Australia, and Europe—or switch currencies anytime below. Choose 2, 3, 4, or 5 days
              per week with 2 free trial classes included.
            </p>
          </div>

          {/* Interactive Currency Dropdown + 30/40/60 Min Duration Controls */}
          <div className="flex flex-col sm:flex-row items-start sm:items-start gap-3">
            <CurrencySelectorDropdown
              currency={curOpt.code}
              onChange={onCurrencyChange}
              detectedCountryName={detectedCountryName}
              isManualOverride={isManualCurrencyOverride}
            />

            <div
              role="group"
              aria-label="Select class duration"
              className="inline-flex items-center gap-1 p-1 bg-[var(--secondary)] rounded-xl border border-[var(--border)] shrink-0"
            >
              {([30, 40, 60] as LessonDuration[]).map((mins) => {
                const isActive = duration === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDuration(mins)}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                      isActive
                        ? 'bg-white text-[var(--foreground)] shadow-sm'
                        : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {mins} min
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mobile Swipe Hint */}
        <div className="mt-6 flex items-center justify-between md:hidden text-xs font-semibold text-[#8C6218]">
          <span>Swipe plans left or right</span>
          <span className="inline-flex items-center gap-1 slide-cue-nudge" aria-hidden="true">
            <span>More plans</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>

        {/* Tuition Cards: Mobile Horizontal Carousel with Peek + Desktop 4-Col Grid */}
        <div className="mt-3 md:mt-10 flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 -mx-4 px-4 md:mx-0 md:px-0 md:pb-0 md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-6 md:overflow-visible gold-scrollbar carousel-peek-nudge items-stretch">
          {activePlans.map((plan) => {
            const monthlyPrice = calculatePrice(plan.baseMonthlyUsd30);
            const compareAtPrice = calculatePrice(plan.compareAtUsd30);
            const perClassRaw = monthlyPrice / plan.classesPerMonth;
            const perClassFormatted =
              curOpt.ratePerUsd >= 50
                ? `${curOpt.symbol}${Math.round(perClassRaw).toLocaleString('en-US')}`
                : `${curOpt.symbol}${perClassRaw.toFixed(2)}`;
            const isFeatured = Boolean(plan.featured);

            return (
              <div
                key={plan.id}
                className={`w-[83vw] max-w-[330px] shrink-0 snap-start md:w-auto md:max-w-none flex flex-col justify-between rounded-2xl p-6 border ${
                  isFeatured
                    ? 'bg-[var(--primary)] text-white border-[#C28E2B] shadow-elegant'
                    : 'bg-white text-[var(--foreground)] border-[var(--border)] border-t-4 border-t-[var(--primary)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3
                      className={`text-lg font-bold ${
                        isFeatured ? 'text-white' : 'text-[var(--foreground)]'
                      }`}
                    >
                      {plan.name}
                    </h3>
                    {plan.badgeText && (
                      <span className="text-xs font-semibold text-[#F5D68E]">
                        {plan.badgeText}
                      </span>
                    )}
                  </div>

                  <p
                    className={`mt-1.5 text-xs ${
                      isFeatured ? 'text-white/80' : 'text-[var(--muted-foreground)]'
                    }`}
                  >
                    {plan.bestFor}
                  </p>

                  <div
                    className={`mt-5 pb-5 border-b ${
                      isFeatured ? 'border-white/15' : 'border-[var(--border)]'
                    }`}
                  >
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                        {formatSimplePrice(monthlyPrice, curOpt.code)}
                      </span>
                      <span
                        className={`text-sm line-through tabular-nums ${
                          isFeatured ? 'text-white/50' : 'text-[var(--muted-foreground)]/70'
                        }`}
                      >
                        {formatSimplePrice(compareAtPrice, curOpt.code)}
                      </span>
                      <span
                        className={`text-xs ${
                          isFeatured ? 'text-white/75' : 'text-[var(--muted-foreground)]'
                        }`}
                      >
                        / month
                      </span>
                    </div>
                    <p
                      className={`mt-1.5 text-xs tabular-nums ${
                        isFeatured ? 'text-[#F5D68E]' : 'text-[var(--primary)]'
                      }`}
                    >
                      {plan.classesPerWeek} days/wk · {plan.classesPerMonth} classes (
                      {perClassFormatted} per {duration}-min session)
                    </p>
                  </div>

                  <ul className="mt-5 space-y-2.5 text-xs sm:text-sm">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            isFeatured ? 'text-[#F5D68E]' : 'text-[var(--primary)]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className={isFeatured ? 'text-white/90' : 'text-[#374151]'}>
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7">
                  <button
                    type="button"
                    onClick={() =>
                      onSelectPlanForTrial(
                        `${plan.name} (${plan.classesPerWeek} days/wk · ${duration} min · ${formatSimplePrice(monthlyPrice, curOpt.code)}/mo · ${curOpt.code})`
                      )
                    }
                    className={`w-full py-2.5 px-4 text-sm font-semibold rounded-xl transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                      isFeatured
                        ? 'bg-[#C28E2B] hover:bg-[#AF7E22] text-white shadow-gold'
                        : 'bg-[var(--primary)] hover:bg-[var(--primary-deep)] text-white'
                    }`}
                  >
                    Book 2 Free Trials
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Custom Plan Note + Cross-Link to Experienced Teachers & Founder */}
        <div className="mt-8 space-y-4">
          <div className="rounded-2xl border border-[#C28E2B]/40 bg-[#FAF7EF] text-[#0F241E] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm shadow-xs">
            <span>
              <strong className="text-[#8C6218]">
                {familyDiscountPercent}% Family Discount &amp; Custom Plans:
              </strong>{' '}
              Need a custom weekly schedule or enrolling multiple siblings? Mention it in your trial form.
            </span>
            <span className="font-semibold text-[#8C6218] sm:whitespace-nowrap">
              PayPal · Credit / Debit Cards · Bank Transfer
            </span>
          </div>

          {onExploreFeaturedTeachers && (
            <div className="rounded-2xl border-2 border-[#C28E2B] bg-[#0B3B2E] px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-elegant text-white">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#07261D] border border-[#F5D68E]/40 text-[#F5D68E] flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Want 1-on-1 classes with our <span className="text-[#F5D68E]">Experienced Teachers &amp; Founder?</span>
                  </h3>
                  <p className="mt-0.5 text-xs sm:text-sm text-white/90">
                    Explore bespoke hourly coaching with Academy Founder Muhammad Usman and our
                    senior certified Qaris and Alimahs.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onExploreFeaturedTeachers}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-gold"
              >
                <span>Meet Founder &amp; Featured Scholars</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
