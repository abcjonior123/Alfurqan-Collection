import {
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  Plus,
  RefreshCw,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type {
  AdminPortalUser,
  FeeMonthRecord,
  FinanceCurrencyCode,
  FinanceFxRates,
  FinanceTransaction,
  InvoiceRecord,
  PaymentRecord,
  TeacherSalaryRecord,
} from '../../server/store';
import StickyHorizontalScroll from './StickyHorizontalScroll';

interface AdminFinancePanelProps {
  token: string;
  students: AdminPortalUser[];
  feeLedger: FeeMonthRecord[];
  invoices: InvoiceRecord[];
  payments: PaymentRecord[];
  teacherSalaries: TeacherSalaryRecord[];
  financeTransactions: FinanceTransaction[];
  financeFxRates: FinanceFxRates;
  onRefreshDashboard: () => Promise<void>;
  onStatusMessage: (msg: string) => void;
}

const CURRENCY_LIST: FinanceCurrencyCode[] = [
  'USD',
  'GBP',
  'EUR',
  'CAD',
  'AUD',
  'SGD',
  'PKR',
];

const EXPENSE_CATEGORIES = [
  'Electricity & Internet Bills',
  'Ads Cost (Meta / Google)',
  'Software & Tools',
  'Office & Equipment',
  'Sadaqah Distributed',
  'Other Expense',
];

const INCOME_CATEGORIES = [
  'Other Income',
  'Course / App Bundle',
  'Sponsorship / Grant',
  'Direct Student Payment',
];

function getCurrentMonthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

function formatMonthLabel(monthKey: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!m) return monthKey;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  return d.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!m) return getCurrentMonthKey();
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatPkr(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-PK')}`;
}

export default function AdminFinancePanel({
  token,
  feeLedger,
  invoices,
  payments,
  financeTransactions,
  financeFxRates,
  onRefreshDashboard,
  onStatusMessage,
}: AdminFinancePanelProps) {
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(getCurrentMonthKey);
  const [fxDraft, setFxDraft] = useState<FinanceFxRates>(financeFxRates);
  const [isSavingFx, setIsSavingFx] = useState(false);

  useEffect(() => {
    setFxDraft(financeFxRates);
  }, [financeFxRates]);

  // Add Expense State
  const [expCategory, setExpCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [expTitle, setExpTitle] = useState('');
  const [expCurrency, setExpCurrency] = useState<FinanceCurrencyCode>('PKR');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expNotes, setExpNotes] = useState('');
  const [isSavingExpense, setIsSavingExpense] = useState(false);

  // Add Other Income State
  const [incCategory, setIncCategory] = useState<string>(INCOME_CATEGORIES[0]);
  const [incTitle, setIncTitle] = useState('');
  const [incCurrency, setIncCurrency] = useState<FinanceCurrencyCode>('USD');
  const [incAmount, setIncAmount] = useState('');
  const [incDate, setIncDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [incNotes, setIncNotes] = useState('');
  const [isSavingIncome, setIsSavingIncome] = useState(false);

  const monthOptions = useMemo(() => {
    const set = new Set<string>();
    const cur = getCurrentMonthKey();
    for (let i = -8; i <= 2; i += 1) {
      set.add(shiftMonthKey(cur, i));
    }
    financeTransactions.forEach((t) => set.add(t.monthKey));
    feeLedger.forEach((f) => set.add(f.monthKey));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [financeTransactions, feeLedger]);

  // Aggregate Monthly Income & Expenses cleanly without double counting
  const monthlySummary = useMemo(() => {
    const usdToPkr = financeFxRates.USD || 278;
    const countedFeeKeys = new Set<string>();
    let feeIncomeUsd = 0;

    for (const row of feeLedger) {
      if (row.monthKey === selectedMonthKey && row.status === 'Paid') {
        countedFeeKeys.add(`${row.studentId}:${selectedMonthKey}`);
        feeIncomeUsd += row.amountUsd || 0;
      }
    }

    for (const inv of invoices) {
      const invMonth = (inv.paidAt || inv.createdAt || '').slice(0, 7);
      if (inv.status === 'Paid' && invMonth === selectedMonthKey) {
        const key = `${inv.studentId}:${selectedMonthKey}`;
        if (!countedFeeKeys.has(key)) {
          countedFeeKeys.add(key);
          feeIncomeUsd += inv.finalAmountUsd || 0;
        }
      }
    }

    let catalogIncomeUsd = 0;
    for (const pay of payments) {
      if (
        pay.status === 'Paid · Verified' &&
        (pay.createdAt || '').startsWith(selectedMonthKey)
      ) {
        if (
          pay.studentId &&
          (pay.itemType === 'tuition' || pay.itemType === 'invoice')
        ) {
          const key = `${pay.studentId}:${selectedMonthKey}`;
          if (!countedFeeKeys.has(key)) {
            countedFeeKeys.add(key);
            feeIncomeUsd += pay.amountUsd || 0;
          }
        } else {
          catalogIncomeUsd += pay.amountUsd || 0;
        }
      }
    }

    const feeIncomePkr = Math.round((feeIncomeUsd + catalogIncomeUsd) * usdToPkr);

    const monthTxs = financeTransactions.filter((t) => t.monthKey === selectedMonthKey);
    const manualIncomePkr = monthTxs
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amountPkr, 0);
    const salaryExpensePkr = monthTxs
      .filter((t) => t.type === 'expense' && t.category === 'Teacher Salary')
      .reduce((sum, t) => sum + t.amountPkr, 0);
    const otherExpensePkr = monthTxs
      .filter((t) => t.type === 'expense' && t.category !== 'Teacher Salary')
      .reduce((sum, t) => sum + t.amountPkr, 0);

    const totalIncomePkr = feeIncomePkr + manualIncomePkr;
    const totalExpensePkr = salaryExpensePkr + otherExpensePkr;
    const netProfitPkr = totalIncomePkr - totalExpensePkr;
    const sadaqahPkr = Math.max(0, Math.round(netProfitPkr * 0.1));

    return {
      feeIncomeUsd: feeIncomeUsd + catalogIncomeUsd,
      feeIncomePkr,
      manualIncomePkr,
      totalIncomePkr,
      salaryExpensePkr,
      otherExpensePkr,
      totalExpensePkr,
      netProfitPkr,
      sadaqahPkr,
      monthTxs,
    };
  }, [feeLedger, invoices, payments, financeTransactions, financeFxRates, selectedMonthKey]);

  const handleSaveFxRates = async () => {
    setIsSavingFx(true);
    try {
      const res = await fetch('/api/admin/finance/fx-rates', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ rates: fxDraft }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onStatusMessage(data.error || 'Could not update exchange rates.');
        return;
      }
      await onRefreshDashboard();
      onStatusMessage('Currency-to-PKR exchange rates updated cleanly.');
    } finally {
      setIsSavingFx(false);
    }
  };

  const handleAddTransaction = async (
    e: FormEvent,
    type: 'income' | 'expense'
  ) => {
    e.preventDefault();
    const title = type === 'income' ? incTitle : expTitle;
    const category = type === 'income' ? incCategory : expCategory;
    const originalCurrency = type === 'income' ? incCurrency : expCurrency;
    const originalAmount = Number(type === 'income' ? incAmount : expAmount);
    const date = type === 'income' ? incDate : expDate;
    const notes = type === 'income' ? incNotes : expNotes;

    if (!title.trim() || !Number.isFinite(originalAmount) || originalAmount <= 0) {
      onStatusMessage('Please enter a valid title and positive amount.');
      return;
    }

    if (type === 'income') setIsSavingIncome(true);
    else setIsSavingExpense(true);

    try {
      const res = await fetch('/api/admin/finance/transactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          type,
          category,
          title: title.trim(),
          monthKey: date.slice(0, 7) || selectedMonthKey,
          date,
          originalCurrency,
          originalAmount,
          exchangeRateToPkr: financeFxRates[originalCurrency] || 1,
          notes: notes.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onStatusMessage(data.error || 'Could not save transaction.');
        return;
      }
      if (type === 'income') {
        setIncTitle('');
        setIncAmount('');
        setIncNotes('');
      } else {
        setExpTitle('');
        setExpAmount('');
        setExpNotes('');
      }
      if (date.slice(0, 7)) {
        setSelectedMonthKey(date.slice(0, 7));
      }
      await onRefreshDashboard();
      onStatusMessage(
        type === 'income'
          ? 'Income entry recorded & converted to PKR.'
          : 'Expense entry recorded & converted to PKR.'
      );
    } finally {
      setIsSavingIncome(false);
      setIsSavingExpense(false);
    }
  };

  const handleDeleteTx = async (id: string) => {
    const res = await fetch(`/api/admin/finance/transactions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      onStatusMessage(data.error || 'Could not delete entry.');
      return;
    }
    await onRefreshDashboard();
    onStatusMessage('Transaction entry removed.');
  };

  const expPreviewPkr = Math.round(
    (Number(expAmount) || 0) * (financeFxRates[expCurrency] || 1)
  );
  const incPreviewPkr = Math.round(
    (Number(incAmount) || 0) * (financeFxRates[incCurrency] || 1)
  );

  return (
    <div className="space-y-6">
      {/* Header & Month Picker */}
      <div className="rounded-2xl border border-[#C28E2B]/40 bg-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
            Monthly P&amp;L · Multi-Currency to PKR · 10% Sadaqah
          </p>
          <h2 className="text-xl font-bold text-[var(--foreground)]">
            Academy Finance, Expenses &amp; Net Profit ({formatMonthLabel(selectedMonthKey)})
          </h2>
          <p className="text-xs text-[var(--muted-foreground)]">
            Automatically includes Paid Student Fees (USD→PKR) and Paid Teacher Salaries (PKR),
            plus all Bills, Ads Cost &amp; Other Income in any currency.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSelectedMonthKey((m) => shiftMonthKey(m, -1))}
            className="w-10 h-10 rounded-xl border border-[var(--border)] bg-[var(--background)] flex items-center justify-center cursor-pointer hover:border-[#C28E2B]"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <select
            value={selectedMonthKey}
            onChange={(e) => setSelectedMonthKey(e.target.value)}
            className="px-3.5 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-[var(--background)] cursor-pointer"
          >
            {monthOptions.map((mk) => (
              <option key={mk} value={mk}>
                {formatMonthLabel(mk)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setSelectedMonthKey((m) => shiftMonthKey(m, 1))}
            className="w-10 h-10 rounded-xl border border-[var(--border)] bg-[var(--background)] flex items-center justify-center cursor-pointer hover:border-[#C28E2B]"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Currency-to-PKR Exchange Rates Strip */}
      <div className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
            Live Conversion Rates to PKR (Editable)
          </p>
          <button
            type="button"
            disabled={isSavingFx}
            onClick={handleSaveFxRates}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-lg cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSavingFx ? 'animate-spin' : ''}`} />
            <span>{isSavingFx ? 'Saving...' : 'Save FX Rates'}</span>
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {(['USD', 'GBP', 'EUR', 'CAD', 'AUD', 'SGD'] as FinanceCurrencyCode[]).map(
            (code) => (
              <div
                key={code}
                className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 sm:px-3 py-2 flex items-center justify-between gap-1.5 min-w-0"
              >
                <span className="text-xs font-bold text-[var(--foreground)] whitespace-nowrap">1 {code} =</span>
                <input
                  type="number"
                  min={1}
                  step="0.5"
                  value={fxDraft[code]}
                  onChange={(e) =>
                    setFxDraft({
                      ...fxDraft,
                      [code]: Number(e.target.value) || 1,
                    })
                  }
                  className="w-16 sm:w-20 min-w-0 px-2 py-1 text-xs font-bold text-right rounded-lg border border-[var(--input)] bg-white tabular-nums"
                />
              </div>
            )
          )}
        </div>
      </div>

      {/* Add Expense + Add Other Income Forms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Add Expense */}
        <form
          onSubmit={(e) => handleAddTransaction(e, 'expense')}
          className="rounded-2xl border border-red-200 bg-white p-5 sm:p-6 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-red-700">
                Outgoing Cost
              </p>
              <h3 className="text-lg font-bold text-[var(--foreground)]">
                Add Expense (Bills, Ads, Tools, Misc)
              </h3>
            </div>
            <TrendingDown className="w-5 h-5 text-red-700" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Category</label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Date</label>
              <input
                type="date"
                required
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Expense Title</label>
            <input
              type="text"
              required
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              placeholder="e.g., Meta Ads Campaign / Fiber Internet Bill"
              className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Currency</label>
              <select
                value={expCurrency}
                onChange={(e) => setExpCurrency(e.target.value as FinanceCurrencyCode)}
                className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-[var(--background)]"
              >
                {CURRENCY_LIST.map((c) => (
                  <option key={c} value={c}>
                    {c} (1 = Rs. {financeFxRates[c]})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Amount ({expCurrency})
              </label>
              <input
                type="number"
                min={0.01}
                step="0.01"
                required
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
              />
            </div>
          </div>

          {Number(expAmount) > 0 && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-bold text-red-800 flex justify-between tabular-nums">
              <span>Converted to PKR:</span>
              <span>{formatPkr(expPreviewPkr)}</span>
            </div>
          )}

          <input
            type="text"
            value={expNotes}
            onChange={(e) => setExpNotes(e.target.value)}
            placeholder="Optional note or invoice reference..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
          />

          <button
            type="submit"
            disabled={isSavingExpense}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isSavingExpense ? 'Recording...' : 'Add Expense Entry'}</span>
          </button>
        </form>

        {/* Add Other Income */}
        <form
          onSubmit={(e) => handleAddTransaction(e, 'income')}
          className="rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Additional Revenue
              </p>
              <h3 className="text-lg font-bold text-[var(--foreground)]">
                Add Other Income (Multi-Currency)
              </h3>
            </div>
            <TrendingUp className="w-5 h-5 text-emerald-700" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Category</label>
              <select
                value={incCategory}
                onChange={(e) => setIncCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              >
                {INCOME_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Date</label>
              <input
                type="date"
                required
                value={incDate}
                onChange={(e) => setIncDate(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Income Title</label>
            <input
              type="text"
              required
              value={incTitle}
              onChange={(e) => setIncTitle(e.target.value)}
              placeholder="e.g., Direct Bank Fee Transfer / Workshop"
              className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Currency</label>
              <select
                value={incCurrency}
                onChange={(e) => setIncCurrency(e.target.value as FinanceCurrencyCode)}
                className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-[var(--background)]"
              >
                {CURRENCY_LIST.map((c) => (
                  <option key={c} value={c}>
                    {c} (1 = Rs. {financeFxRates[c]})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Amount ({incCurrency})
              </label>
              <input
                type="number"
                min={0.01}
                step="0.01"
                required
                value={incAmount}
                onChange={(e) => setIncAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
              />
            </div>
          </div>

          {Number(incAmount) > 0 && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800 flex justify-between tabular-nums">
              <span>Converted to PKR:</span>
              <span>{formatPkr(incPreviewPkr)}</span>
            </div>
          )}

          <input
            type="text"
            value={incNotes}
            onChange={(e) => setIncNotes(e.target.value)}
            placeholder="Optional note or sender details..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
          />

          <button
            type="submit"
            disabled={isSavingIncome}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isSavingIncome ? 'Recording...' : 'Add Income Entry'}</span>
          </button>
        </form>
      </div>

      {/* Unified Monthly Ledger Table */}
      <div className="rounded-2xl border border-[var(--border)] bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[var(--foreground)]">
            {formatMonthLabel(selectedMonthKey)} Transactions &amp; Auto-Synced Entries
          </h3>
          <span className="text-xs text-[var(--muted-foreground)] tabular-nums">
            Verified Student Fees Auto-Included: ${monthlySummary.feeIncomeUsd} USD (
            {formatPkr(monthlySummary.feeIncomePkr)})
          </span>
        </div>

        <StickyHorizontalScroll>
          <table className="w-full min-w-[780px] text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--background)] text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Category &amp; Description</th>
                <th className="py-3 px-4">Original Amount</th>
                <th className="py-3 px-4 text-right">Amount (PKR)</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {/* Auto-synced Paid Tuition / Catalog Income Summary Row */}
              {monthlySummary.feeIncomeUsd > 0 && (
                <tr className="bg-emerald-50/40">
                  <td className="py-3 px-4 tabular-nums text-[var(--muted-foreground)]">
                    {selectedMonthKey}
                  </td>
                  <td className="py-3 px-4 font-bold text-emerald-700">Auto Income</td>
                  <td className="py-3 px-4">
                    <p className="font-bold text-[var(--foreground)]">
                      Verified Student Tuition Fees &amp; Store Sales
                    </p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      Auto-synced from Fee Details, Invoices &amp; PayPal Receipts
                    </p>
                  </td>
                  <td className="py-3 px-4 tabular-nums font-semibold">
                    ${monthlySummary.feeIncomeUsd} USD @ Rs. {financeFxRates.USD}
                  </td>
                  <td className="py-3 px-4 text-right font-extrabold text-emerald-800 tabular-nums">
                    + {formatPkr(monthlySummary.feeIncomePkr)}
                  </td>
                  <td className="py-3 px-4 text-right text-xs text-[var(--muted-foreground)]">
                    Auto-Synced
                  </td>
                </tr>
              )}

              {monthlySummary.monthTxs.map((tx) => (
                <tr key={tx.id}>
                  <td className="py-3 px-4 tabular-nums whitespace-nowrap">{tx.date}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`font-bold ${
                        tx.type === 'income' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {tx.type === 'income' ? 'Income' : 'Expense'}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-bold text-[var(--foreground)]">{tx.title}</p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {tx.category}
                      {tx.notes ? ` · ${tx.notes}` : ''}
                    </p>
                  </td>
                  <td className="py-3 px-4 tabular-nums text-xs">
                    {tx.originalCurrency}{' '}
                    {tx.originalAmount.toLocaleString('en-US', {
                      maximumFractionDigits: 2,
                    })}
                    {tx.originalCurrency !== 'PKR' ? ` @ ${tx.exchangeRateToPkr}` : ''}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-bold tabular-nums ${
                      tx.type === 'income' ? 'text-emerald-800' : 'text-red-800'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'} {formatPkr(tx.amountPkr)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {tx.sourceRef ? (
                      <span className="text-xs text-[var(--muted-foreground)]">Salary Sync</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDeleteTx(tx.id)}
                        className="p-1.5 text-red-700 border border-red-200 rounded-lg cursor-pointer hover:bg-red-50"
                        aria-label={`Delete ${tx.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}

              {monthlySummary.feeIncomeUsd === 0 && monthlySummary.monthTxs.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-sm text-[var(--muted-foreground)]"
                  >
                    No transactions recorded yet for {formatMonthLabel(selectedMonthKey)}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </StickyHorizontalScroll>
      </div>

      {/* Bottom Monthly Profit & 10% Sadaqah Summary Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-emerald-200 bg-white p-5">
          <p className="text-xs font-semibold text-emerald-700">Total Monthly Income</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-800 tabular-nums">
            {formatPkr(monthlySummary.totalIncomePkr)}
          </p>
          <p className="mt-1 text-[11px] text-[var(--muted-foreground)] tabular-nums">
            Fees {formatPkr(monthlySummary.feeIncomePkr)} + Other{' '}
            {formatPkr(monthlySummary.manualIncomePkr)}
          </p>
        </div>

        <div className="rounded-2xl border border-red-200 bg-white p-5">
          <p className="text-xs font-semibold text-red-700">Total Monthly Expenses</p>
          <p className="mt-1 text-2xl font-extrabold text-red-800 tabular-nums">
            {formatPkr(monthlySummary.totalExpensePkr)}
          </p>
          <p className="mt-1 text-[11px] text-[var(--muted-foreground)] tabular-nums">
            Salaries {formatPkr(monthlySummary.salaryExpensePkr)} + Bills/Ads{' '}
            {formatPkr(monthlySummary.otherExpensePkr)}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--primary)]/40 bg-[var(--primary)] text-white p-5">
          <p className="text-xs font-semibold text-[#F5D68E]">Monthly Net Profit</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums">
            {formatPkr(monthlySummary.netProfitPkr)}
          </p>
          <p className="mt-1 text-[11px] text-[#E6EFEA]">
            After Teacher Salaries &amp; Operating Costs
          </p>
        </div>

        <div className="rounded-2xl border-2 border-[#C28E2B] bg-[#FFFDF7] p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218] inline-flex items-center gap-1.5">
            <HeartHandshake className="w-4 h-4 text-[#C28E2B]" />
            <span>10% Monthly Sadaqah</span>
          </p>
          <p className="mt-1 text-2xl font-extrabold text-[#0B3B2E] tabular-nums">
            {formatPkr(monthlySummary.sadaqahPkr)}
          </p>
          <p className="mt-1 text-[11px] text-[#8C6218]">
            10% of positive monthly net profit allocated for charity
          </p>
        </div>
      </div>
    </div>
  );
}
