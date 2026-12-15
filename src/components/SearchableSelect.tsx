import { Check, ChevronDown, Clock, Globe, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  getTimezonesForCountry,
  resolveCountryAndTimezone,
  WORLD_COUNTRIES_TIMEZONES,
} from '../data/worldCountriesTimezones';

export interface SearchableSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
  keywords?: string;
  disabled?: boolean;
}

interface SearchableSelectProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
}

export function SearchableSelect({
  id,
  ariaLabel,
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  searchPlaceholder = 'Type to search...',
  emptyText = 'No matching options found',
  disabled = false,
  className = '',
  buttonClassName = '',
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const hay = `${opt.label} ${opt.sublabel || ''} ${opt.badge || ''} ${opt.keywords || ''} ${opt.value}`.toLowerCase();
      return hay.includes(q);
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);
    const onPointerDown = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    if (disabled) return;
    setOpen((prev) => {
      if (!prev) setQuery('');
      return !prev;
    });
  };

  const handleSelect = (opt: SearchableSelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={handleToggle}
        className={
          buttonClassName ||
          `w-full rounded-xl border border-[var(--border)] bg-white px-3.5 py-2.5 text-left text-sm text-[var(--ink)] flex items-center justify-between gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/25 focus:border-[var(--primary)] ${
            disabled ? 'opacity-60 cursor-not-allowed bg-[#F8FAFC]' : 'cursor-pointer hover:border-[var(--primary)]/50'
          }`
        }
      >
        <span className="truncate flex items-center gap-2 min-w-0">
          {selectedOption ? (
            <>
              <span className="truncate font-medium">{selectedOption.label}</span>
              {selectedOption.badge && (
                <span className="shrink-0 text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[var(--surface-soft)] text-[var(--primary)] tabular-nums">
                  {selectedOption.badge}
                </span>
              )}
            </>
          ) : (
            <span className="text-[var(--ink-soft)] truncate">{placeholder}</span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-[var(--ink-soft)] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          className="absolute left-0 right-0 mt-1.5 z-50 rounded-xl border border-[var(--border)] bg-white shadow-xl overflow-hidden"
          role="listbox"
        >
          {/* Sticky top search line */}
          <div className="p-2 border-b border-[var(--border)] bg-[#FAFCFB] sticky top-0 z-10">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-[var(--ink-soft)] absolute left-2.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActiveIndex((prev) => Math.min(filteredOptions.length - 1, prev + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActiveIndex((prev) => Math.max(0, prev - 1));
                  } else if (e.key === 'Enter' && filteredOptions[activeIndex]) {
                    e.preventDefault();
                    handleSelect(filteredOptions[activeIndex]);
                  }
                }}
                placeholder={searchPlaceholder}
                className="w-full rounded-lg border border-[var(--border)] bg-white pl-8 pr-7 py-1.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-[#F3F4F6]">
            {filteredOptions.length === 0 ? (
              <div className="px-3.5 py-4 text-xs text-center text-[var(--ink-soft)]">
                {emptyText}
              </div>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === activeIndex;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={opt.disabled}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(opt)}
                    className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                      opt.disabled
                        ? 'opacity-50 cursor-not-allowed bg-[#F9FAFB]'
                        : isSelected
                          ? 'bg-[#EEF7F3] text-[var(--primary)] font-bold cursor-pointer'
                          : isHighlighted
                            ? 'bg-[#F3F7F5] text-[var(--ink)] cursor-pointer'
                            : 'text-[var(--ink)] hover:bg-[#F8FAFC] cursor-pointer'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate">{opt.label}</span>
                        {opt.badge && (
                          <span className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--surface-soft)] text-[var(--primary)] tabular-nums">
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      {opt.sublabel && (
                        <p className="text-[11px] text-[var(--ink-soft)] truncate mt-0.5 font-normal">
                          {opt.sublabel}
                        </p>
                      )}
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface CountryTimezoneFieldsProps {
  country: string;
  timezone: string;
  onChange: (next: { country: string; timezone: string; dialCode?: string }) => void;
  countryLabel?: string;
  timezoneLabel?: string;
  autoDetectedBadge?: string;
  compact?: boolean;
}

export function CountryTimezoneFields({
  country,
  timezone,
  onChange,
  countryLabel = 'Country',
  timezoneLabel = 'Country Timezone',
  autoDetectedBadge,
  compact = false,
}: CountryTimezoneFieldsProps) {
  const countryOptions = useMemo<SearchableSelectOption[]>(
    () =>
      WORLD_COUNTRIES_TIMEZONES.map((c) => ({
        value: c.name,
        label: c.name,
        sublabel:
          c.timezones.length === 1
            ? c.timezones[0]
            : `${c.timezones.length} regional timezones`,
        keywords: `${c.code} ${c.dialCode} ${c.timezones.join(' ')}`,
      })),
    []
  );

  const resolved = useMemo(
    () => resolveCountryAndTimezone(country, timezone),
    [country, timezone]
  );

  const countryTimezones = useMemo(
    () => getTimezonesForCountry(resolved.country),
    [resolved.country]
  );

  const timezoneOptions = useMemo<SearchableSelectOption[]>(
    () =>
      countryTimezones.map((tz) => ({
        value: tz,
        label: tz,
        keywords: `${resolved.country} ${tz}`,
      })),
    [countryTimezones, resolved.country]
  );

  const hasSingleTimezone = countryTimezones.length <= 1;

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <label className="text-xs font-semibold text-[var(--ink)] flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[var(--primary)]" />
            <span>{countryLabel}</span>
          </label>
          {autoDetectedBadge && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EEF7F3] text-[var(--primary)] border border-[#BFE0D0]">
              {autoDetectedBadge}
            </span>
          )}
        </div>
        <SearchableSelect
          ariaLabel={countryLabel}
          value={resolved.country}
          onChange={(nextCountry) => {
            const matched = WORLD_COUNTRIES_TIMEZONES.find(
              (c) => c.name === nextCountry
            );
            const nextTzs = getTimezonesForCountry(nextCountry);
            onChange({
              country: nextCountry,
              timezone: nextTzs[0] || 'UTC',
              dialCode: matched?.dialCode,
            });
          }}
          options={countryOptions}
          placeholder="Select country"
          searchPlaceholder="Type country name or +code..."
        />
      </div>

      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <label className="text-xs font-semibold text-[var(--ink)] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[var(--primary)]" />
            <span>{timezoneLabel}</span>
          </label>
          <span className="text-[10px] font-semibold text-[var(--ink-soft)] tabular-nums">
            {hasSingleTimezone
              ? 'Auto-selected (Single timezone)'
              : `${countryTimezones.length} timezones in ${resolved.country}`}
          </span>
        </div>

        {hasSingleTimezone ? (
          <div className="w-full rounded-xl border border-[#CFE3D9] bg-[#F5FAF7] px-3.5 py-2.5 text-sm text-[var(--primary)] font-semibold flex items-center justify-between gap-2">
            <span className="truncate">{countryTimezones[0] || resolved.timezone}</span>
            <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-[#CFE3D9] text-[var(--primary)]">
              Auto
            </span>
          </div>
        ) : (
          <SearchableSelect
            ariaLabel={timezoneLabel}
            value={
              countryTimezones.includes(timezone)
                ? timezone
                : countryTimezones[0] || resolved.timezone
            }
            onChange={(nextTz) =>
              onChange({
                country: resolved.country,
                timezone: nextTz,
              })
            }
            options={timezoneOptions}
            placeholder={`Select ${resolved.country} timezone`}
            searchPlaceholder={`Search ${resolved.country} timezone...`}
          />
        )}
      </div>
    </div>
  );
}
