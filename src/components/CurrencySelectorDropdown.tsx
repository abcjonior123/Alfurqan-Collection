import { Globe } from 'lucide-react';
import { getOrderedWorldCurrencies } from '../utils/currencyEngine';

interface CurrencySelectorDropdownProps {
  currency: string;
  onChange: (nextCode: string) => void;
  detectedCountryName?: string;
  isManualOverride?: boolean;
  compact?: boolean;
  label?: string;
}

export default function CurrencySelectorDropdown({
  currency,
  onChange,
  detectedCountryName,
  isManualOverride = false,
  compact = false,
  label = 'Display Currency',
}: CurrencySelectorDropdownProps) {
  const ordered = getOrderedWorldCurrencies();

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <label
          htmlFor={`currency-select-${compact ? 'compact' : 'main'}`}
          className="sr-only"
        >
          {label}
        </label>
        <div className="relative inline-flex items-center">
          <Globe
            className="w-4 h-4 text-[var(--primary)] absolute left-3 pointer-events-none"
            aria-hidden="true"
          />
          <select
            id={`currency-select-${compact ? 'compact' : 'main'}`}
            aria-label={label}
            value={currency}
            onChange={(e) => onChange(e.target.value)}
            className={`appearance-none rounded-xl border border-[#C28E2B]/45 bg-white text-[var(--foreground)] font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--ring)] cursor-pointer pr-8 ${
              compact ? 'pl-9 py-2 text-xs' : 'pl-9 py-2.5 text-xs sm:text-sm'
            }`}
          >
            {ordered.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol}) — {c.name}
              </option>
            ))}
          </select>
          <span
            className="pointer-events-none absolute right-2.5 text-[10px] text-[var(--muted-foreground)]"
            aria-hidden="true"
          >
            ▼
          </span>
        </div>
      </div>
      {!compact && (
        <p className="text-[11px] text-[var(--muted-foreground)]">
          {isManualOverride
            ? `Showing prices in ${currency} (manual selection)`
            : detectedCountryName
              ? `Auto-detected for ${detectedCountryName} (${currency})`
              : `Auto-detected local currency (${currency})`}
        </p>
      )}
    </div>
  );
}
