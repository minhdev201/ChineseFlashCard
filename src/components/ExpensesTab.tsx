import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  List,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
  X,
} from 'lucide-react';
import { ExpenseCategoriesManager } from '@/components/ExpenseCategoriesManager';
import { ExpensesDashboard } from '@/components/ExpensesDashboard';
import {
  clampMonth,
  currencyFormat,
  defaultExpenseCategories,
  deleteExpense,
  getMonthLastDay,
  listExpenseCategories,
  listExpensesInRange,
  localDate,
  maxExpenseAmount,
  maxExpenseNoteLength,
  resolveCategory,
  saveExpense,
  shiftMonth,
  type Expense,
  type ExpenseCategory,
  type ExpenseCategoryItem,
} from '@/lib/expenses';

const monthFormat = new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' });
const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short' });
const fieldClass = 'min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200';
const iconButton = 'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-slate-100 disabled:opacity-50';
const primaryButton = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50';

type ExpensesView = 'dashboard' | 'list';

interface ExpenseForm {
  id?: string;
  amount: string;
  date: string;
  category: ExpenseCategory;
  note: string;
}

const fallbackCategories: ExpenseCategoryItem[] = defaultExpenseCategories.map((item) => ({
  id: item.key,
  ...item,
}));

export function ExpensesTab({ userId }: { userId: string }) {
  const currentCalendarMonth = localDate(new Date()).slice(0, 7);
  const [month, setMonth] = useState(currentCalendarMonth);
  const [view, setView] = useState<ExpensesView>('dashboard');
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [categories, setCategories] = useState<ExpenseCategoryItem[]>(fallbackCategories);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [categoriesRevision, setCategoriesRevision] = useState(0);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [allExpenses, setAllExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [form, setForm] = useState<ExpenseForm | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const amountField = useRef<HTMLInputElement>(null);
  const formOpen = form !== null;

  useEffect(() => {
    if (formOpen) amountField.current?.focus();
  }, [formOpen]);

  useEffect(() => {
    const controller = new AbortController();
    listExpenseCategories(userId, controller.signal).then(
      (rows) => {
        if (controller.signal.aborted) return;
        setCategories(rows);
        setCategoriesLoaded(true);
      },
      () => {
        // Keep current categories if reloading fails transiently
      },
    );
    return () => controller.abort();
  }, [userId, categoriesRevision]);

  useEffect(() => {
    const controller = new AbortController();
    const startMonth = clampMonth(shiftMonth(month, -5));
    const startDate = `${startMonth}-01`;
    const endDate = getMonthLastDay(month);

    listExpensesInRange(userId, startDate, endDate, controller.signal).then(
      (rows) => {
        if (controller.signal.aborted) return;
        setAllExpenses(rows);
        setLoading(false);
      },
      () => {
        if (controller.signal.aborted) return;
        setLoadFailed(true);
        setLoading(false);
      },
    );
    return () => controller.abort();
  }, [userId, month, revision]);

  function refresh(nextMonth = month) {
    setLoading(true);
    setLoadFailed(false);
    setMonth(clampMonth(nextMonth));
    setRevision((value) => value + 1);
  }

  function openForm(expense?: Expense) {
    setMessage('');
    const today = localDate(new Date());
    const defaultCategory =
      categories.find((c) => c.key === 'food')?.key ?? categories[0]?.key ?? 'other';
    setForm(expense ? {
      id: expense.id,
      amount: String(expense.amount),
      date: expense.spent_on,
      category: expense.category,
      note: expense.note ?? '',
    } : {
      amount: '',
      date: today,
      category: defaultCategory,
      note: '',
    });
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || busy) return;
    const amount = Number(form.amount);
    if (!/^[0-9]+$/.test(form.amount) || amount < 1 || amount > maxExpenseAmount) {
      setMessage('Nhập số tiền nguyên từ 1 đến ' + currencyFormat.format(maxExpenseAmount) + '.');
      return;
    }

    setBusy(true);
    setMessage('');
    try {
      await saveExpense(userId, {
        amount,
        spent_on: form.date,
        category: form.category,
        note: form.note.trim() || null,
      }, form.id);
      setForm(null);
      refresh(form.date.slice(0, 7));
    } catch {
      setMessage('Không lưu được khoản chi. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(expense: Expense) {
    if (busy || !window.confirm('Xóa khoản chi ' + currencyFormat.format(expense.amount) + '?')) return;
    setBusy(true);
    setMessage('');
    try {
      await deleteExpense(userId, expense.id);
      refresh();
    } catch {
      setMessage('Không xóa được khoản chi. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  function handleSelectCategoryFromDashboard(category: ExpenseCategory) {
    setCategoryFilter(category);
    setView('list');
  }

  function handleCategoriesChanged(options?: {
    deletedKey?: string;
    refreshExpenses?: boolean;
  }) {
    setCategoriesRevision((value) => value + 1);
    if (options?.deletedKey && categoryFilter === options.deletedKey) {
      setCategoryFilter('all');
    }
    if (options?.refreshExpenses) {
      refresh();
    }
  }

  const currentExpenses = useMemo(
    () => allExpenses.filter((expense) => expense.spent_on.slice(0, 7) === month),
    [allExpenses, month],
  );

  const filterCategories = useMemo(() => {
    const knownKeys = new Set(categories.map((c) => c.key));
    const extras: ExpenseCategoryItem[] = [];
    for (const expense of currentExpenses) {
      if (!knownKeys.has(expense.category)) {
        knownKeys.add(expense.category);
        const info = resolveCategory(categories, expense.category);
        extras.push({
          id: expense.category,
          key: expense.category,
          label: info.label,
          color: info.color,
          sort_order: 999,
        });
      }
    }
    return [...categories, ...extras];
  }, [categories, currentExpenses]);

  const filteredExpenses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return currentExpenses.filter((expense) => {
      if (categoryFilter !== 'all' && expense.category !== categoryFilter) return false;
      if (!query) return true;
      const noteText = (expense.note ?? '').toLowerCase();
      const catText = resolveCategory(categories, expense.category).label.toLowerCase();
      const amountText = String(expense.amount);
      return noteText.includes(query) || catText.includes(query) || amountText.includes(query);
    });
  }, [categories, currentExpenses, categoryFilter, searchQuery]);

  const monthTotal = useMemo(
    () => currentExpenses.reduce((sum, expense) => sum + expense.amount, 0),
    [currentExpenses],
  );
  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((sum, expense) => sum + expense.amount, 0),
    [filteredExpenses],
  );

  const monthLabel = monthFormat.format(new Date(month + '-01T00:00:00'));
  const isViewingCurrentMonth = month === currentCalendarMonth;

  return (
    <section className="mx-auto w-full max-w-6xl space-y-4 p-1 sm:p-0 pb-8" aria-labelledby="expenses-heading">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 id="expenses-heading" className="text-2xl font-bold tracking-tight text-slate-900">Chi tiêu</h1>
          <p className="text-sm text-slate-600">Theo dõi chi tiêu hàng tháng</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Toggle */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1" role="tablist" aria-label="Chế độ xem chi tiêu">
            <button
              type="button"
              role="tab"
              aria-selected={view === 'dashboard'}
              onClick={() => setView('dashboard')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all ${
                view === 'dashboard'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              Tổng quan
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'list'}
              onClick={() => setView('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all ${
                view === 'list'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="h-4 w-4" aria-hidden="true" />
              Danh sách
              {!loading && !loadFailed && (
                <span className="rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-700">
                  {currentExpenses.length}
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            disabled={busy || !categoriesLoaded}
            onClick={() => setCategoryManagerOpen(true)}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            <Tags className="h-4 w-4 text-slate-500" aria-hidden="true" />
            Danh mục
          </button>

          {!form && (
            <button type="button" className={primaryButton} disabled={busy} onClick={() => openForm()}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Thêm khoản chi
            </button>
          )}
        </div>
      </div>

      {/* Month Navigator Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 sm:px-4">
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            className={iconButton}
            aria-label="Tháng trước"
            title="Tháng trước"
            disabled={busy || month === '1900-01'}
            onClick={() => refresh(shiftMonth(month, -1))}
          >
            <ChevronLeft className="h-5 w-5 text-slate-600" aria-hidden="true" />
          </button>
          <span
            className="min-w-[140px] text-center text-sm font-semibold capitalize text-slate-900 sm:min-w-[170px] sm:text-base"
            aria-live="polite"
          >
            {monthLabel}
          </span>
          <button
            type="button"
            className={iconButton}
            aria-label="Tháng sau"
            title="Tháng sau"
            disabled={busy || month === '9999-12'}
            onClick={() => refresh(shiftMonth(month, 1))}
          >
            <ChevronRight className="h-5 w-5 text-slate-600" aria-hidden="true" />
          </button>

          {!isViewingCurrentMonth && (
            <button
              type="button"
              disabled={busy}
              onClick={() => refresh(currentCalendarMonth)}
              className="ml-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              Tháng này
            </button>
          )}
        </div>

        <div className="px-1 text-right" aria-live="polite">
          <span className="text-xs text-slate-600">Tổng chi tháng: </span>
          <span className="text-sm font-bold tabular-nums text-slate-900 sm:text-base">
            {loading || loadFailed ? '—' : currencyFormat.format(monthTotal)}
          </span>
        </div>
      </div>

      {/* Add / Edit Form */}
      {form && (
        <form onSubmit={handleSave} className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold text-slate-900">{form.id ? 'Sửa khoản chi' : 'Thêm khoản chi'}</h2>
            <button
              type="button"
              disabled={busy}
              onClick={() => { setForm(null); setMessage(''); }}
              aria-label="Đóng biểu mẫu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2" disabled={busy}>
            <label className="min-w-0 space-y-1 text-sm font-medium text-slate-700">
              <span>Số tiền (VND)</span>
              <input ref={amountField} className={fieldClass} inputMode="numeric" required maxLength={10}
                placeholder="Ví dụ: 50000"
                value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} />
            </label>
            <label className="min-w-0 space-y-1 text-sm font-medium text-slate-700">
              <span>Ngày chi</span>
              <input className={fieldClass} type="date" required min="1900-01-01" max="9999-12-31"
                value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
            </label>
            <label className="min-w-0 space-y-1 text-sm font-medium text-slate-700">
              <span>Danh mục</span>
              <select className={fieldClass} value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}>
                {categories.map((cat) => (
                  <option key={cat.key} value={cat.key}>{cat.label}</option>
                ))}
                {!categories.some((cat) => cat.key === form.category) && (
                  <option value={form.category}>
                    {resolveCategory(categories, form.category).label}
                  </option>
                )}
              </select>
            </label>
            <label className="min-w-0 space-y-1 text-sm font-medium text-slate-700">
              <span>Ghi chú (tùy chọn)</span>
              <textarea className={fieldClass} rows={2} maxLength={maxExpenseNoteLength}
                placeholder="Ví dụ: Ăn trưa, đổ xăng..."
                value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} />
            </label>
          </fieldset>
          {message && <p role="alert" className="text-sm text-rose-700">{message}</p>}
          <div className="flex flex-wrap gap-2">
            <button className={primaryButton} type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu khoản chi'}</button>
            <button type="button" className="min-h-10 rounded-xl px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
              disabled={busy} onClick={() => { setForm(null); setMessage(''); }}>
              Hủy
            </button>
          </div>
        </form>
      )}

      {!form && message && <p role="alert" className="text-sm text-rose-700">{message}</p>}

      {/* Content */}
      {view === 'dashboard' ? (
        <ExpensesDashboard
          key={month}
          month={month}
          monthLabel={monthLabel}
          categories={categories}
          currentExpenses={currentExpenses}
          allExpenses={allExpenses}
          loading={loading}
          loadFailed={loadFailed}
          busy={busy}
          formOpen={formOpen}
          onRetry={() => refresh()}
          onSelectMonth={(nextMonth) => refresh(nextMonth)}
          onSelectCategory={handleSelectCategoryFromDashboard}
          onEdit={(expense) => openForm(expense)}
          onAddNew={() => openForm()}
          onOpenList={() => {
            setCategoryFilter('all');
            setView('list');
          }}
        />
      ) : (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" aria-busy={loading}>
          {/* Filters */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${
                  categoryFilter === 'all'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Tất cả ({currentExpenses.length})
              </button>
              {filterCategories.map((cat) => {
                const count = currentExpenses.filter((e) => e.category === cat.key).length;
                const active = categoryFilter === cat.key;
                const info = resolveCategory(categories, cat.key);
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setCategoryFilter(cat.key)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${active ? 'bg-white' : info.style.dot}`} />
                    {info.label} ({count})
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Tìm ghi chú, danh mục..."
                aria-label="Tìm khoản chi"
                className="min-h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          {!loading && !loadFailed && (categoryFilter !== 'all' || searchQuery.trim()) && (() => {
            const activeCategoryInfo =
              categoryFilter !== 'all' ? resolveCategory(categories, categoryFilter) : null;
            const sharePct = monthTotal > 0 ? (filteredTotal / monthTotal) * 100 : 0;
            const avgFiltered =
              filteredExpenses.length > 0
                ? Math.round(filteredTotal / filteredExpenses.length)
                : 0;
            const accentHex = activeCategoryInfo?.style.hex ?? '#4f46e5';
            const accentBar = activeCategoryInfo?.style.bar ?? 'bg-indigo-600';
            const trimmedQuery = searchQuery.trim();

            return (
              <div
                className="border-y border-slate-200 border-l-[3px] bg-slate-50/70 px-4 py-3"
                style={{ borderLeftColor: accentHex }}
                aria-live="polite"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  {/* Metrics */}
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 sm:flex sm:flex-wrap sm:items-center">
                    <div>
                      <p className="text-[11px] font-medium text-slate-600">Tổng đã lọc</p>
                      <p className="text-lg font-bold tabular-nums leading-tight text-slate-900">
                        {currencyFormat.format(filteredTotal)}
                      </p>
                    </div>

                    <div className="hidden h-8 w-px bg-slate-200 sm:block" aria-hidden="true" />

                    <div>
                      <p className="text-[11px] font-medium text-slate-600">Số khoản</p>
                      <p className="text-sm font-bold tabular-nums text-slate-900">
                        {filteredExpenses.length}
                        <span className="ml-1 text-xs font-normal text-slate-600">
                          / {currentExpenses.length}
                        </span>
                      </p>
                    </div>

                    <div className="hidden h-8 w-px bg-slate-200 sm:block" aria-hidden="true" />

                    <div>
                      <p className="text-[11px] font-medium text-slate-600">TB / khoản</p>
                      <p className="text-sm font-bold tabular-nums text-slate-900">
                        {filteredExpenses.length > 0 ? currencyFormat.format(avgFiltered) : '—'}
                      </p>
                    </div>

                    {monthTotal > 0 && (
                      <>
                        <div className="hidden h-8 w-px bg-slate-200 sm:block" aria-hidden="true" />
                        <div className="min-w-[116px]">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="text-[11px] font-medium text-slate-600">Tỷ trọng</p>
                            <span className="text-xs font-semibold tabular-nums text-slate-900">
                              {sharePct.toFixed(1)}%
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${accentBar}`}
                              style={{ width: `${Math.min(sharePct, 100)}%` }}
                            />
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Active context + Clear */}
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {(activeCategoryInfo || trimmedQuery) && (
                      <span className="text-slate-600">
                        {activeCategoryInfo ? activeCategoryInfo.label : ''}
                        {activeCategoryInfo && trimmedQuery ? ' · ' : ''}
                        {trimmedQuery ? `“${trimmedQuery}”` : ''}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => { setCategoryFilter('all'); setSearchQuery(''); }}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-slate-700 transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Xóa bộ lọc
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {loading && <p role="status" className="p-2 text-sm text-slate-600">Đang tải khoản chi…</p>}
          {loadFailed && (
            <div className="flex flex-wrap items-center gap-2 p-2">
              <p role="alert" className="text-sm text-rose-700">Không tải được khoản chi.</p>
              <button type="button" onClick={() => refresh()} className="min-h-10 px-2 text-sm font-semibold text-indigo-700">
                Thử lại
              </button>
            </div>
          )}
          {!loading && !loadFailed && (
            filteredExpenses.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                {currentExpenses.length === 0
                  ? 'Tháng này chưa có khoản chi.'
                  : 'Không tìm thấy khoản chi phù hợp với bộ lọc.'}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {filteredExpenses.map((expense) => {
                  const info = resolveCategory(categories, expense.category);
                  return (
                    <li key={expense.id} className="flex items-start justify-between gap-2 py-3 sm:items-center sm:gap-4">
                      <div className="min-w-0 break-words">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold tabular-nums text-slate-900">
                            {currencyFormat.format(expense.amount)}
                          </p>
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                            <span className={`h-2 w-2 rounded-full ${info.style.dot}`} />
                            {info.label}
                          </span>
                          <time className="text-xs text-slate-600" dateTime={expense.spent_on}>
                            {dateFormat.format(new Date(expense.spent_on + 'T00:00:00'))}
                          </time>
                        </div>
                        {expense.note && (
                          <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-700">{expense.note}</p>
                        )}
                      </div>
                      <div className="flex shrink-0">
                        <button type="button" className={iconButton + ' text-slate-600'} disabled={busy || !!form}
                          aria-label="Sửa khoản chi" title="Sửa khoản chi" onClick={() => openForm(expense)}>
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button type="button" className={iconButton + ' text-rose-600'} disabled={busy || !!form}
                          aria-label="Xóa khoản chi" title="Xóa khoản chi" onClick={() => void handleDelete(expense)}>
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )
          )}
        </div>
      )}

      {categoryManagerOpen && (
        <ExpenseCategoriesManager
          userId={userId}
          categories={categories}
          onClose={() => setCategoryManagerOpen(false)}
          onChanged={handleCategoriesChanged}
        />
      )}
    </section>
  );
}
