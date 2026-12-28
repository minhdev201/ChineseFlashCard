import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Car,
  MoreHorizontal,
  Pencil,
  Plus,
  Receipt,
  ShoppingBag,
  Tag,
  TrendingDown,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import {
  currencyFormat,
  formatCompactVnd,
  getDaysInMonth,
  localDate,
  resolveCategory,
  shiftMonth,
  type CategoryColorStyle,
  type Expense,
  type ExpenseCategory,
  type ExpenseCategoryItem,
} from '@/lib/expenses';

const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short' });
const shortMonthFormat = new Intl.DateTimeFormat('vi-VN', { month: 'short' });
const fullMonthFormat = new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' });

const defaultCategoryIcons: Record<string, typeof Utensils> = {
  food: Utensils,
  transport: Car,
  shopping: ShoppingBag,
  bills: Receipt,
  other: MoreHorizontal,
};

function getCategoryIcon(key: string) {
  return defaultCategoryIcons[key] ?? Tag;
}

interface ExpensesDashboardProps {
  month: string;
  monthLabel: string;
  categories: ExpenseCategoryItem[];
  currentExpenses: Expense[];
  allExpenses: Expense[];
  loading: boolean;
  loadFailed: boolean;
  busy: boolean;
  formOpen: boolean;
  onRetry: () => void;
  onSelectMonth: (month: string) => void;
  onSelectCategory: (category: ExpenseCategory) => void;
  onEdit: (expense: Expense) => void;
  onAddNew: () => void;
  onOpenList: () => void;
}

interface CategorySummary {
  category: ExpenseCategory;
  label: string;
  style: CategoryColorStyle;
  amount: number;
  count: number;
  pct: number;
}

interface TrendPoint {
  month: string;
  shortLabel: string;
  fullLabel: string;
  total: number;
  count: number;
}

interface DayPoint {
  day: number;
  date: string;
  total: number;
  count: number;
}

function CategoryDonut({
  items,
  total,
  activeCategory,
  onHover,
  onSelect,
}: {
  items: CategorySummary[];
  total: number;
  activeCategory: ExpenseCategory | null;
  onHover: (category: ExpenseCategory | null) => void;
  onSelect: (category: ExpenseCategory) => void;
}) {
  const size = 172;
  const stroke = 20;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    if (total <= 0) return [];
    let cumulative = 0;
    return items
      .filter((item) => item.amount > 0)
      .map((item) => {
        const fraction = item.amount / total;
        const length = fraction * circumference;
        const offset = -cumulative;
        cumulative += length;
        return { item, length, offset };
      });
  }, [items, total, circumference]);

  const activeItem = activeCategory
    ? items.find((item) => item.category === activeCategory) ?? null
    : null;

  return (
    <div className="relative mx-auto flex h-[172px] w-[172px] shrink-0 items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        role="img"
        aria-label="Biểu đồ tròn phân bổ chi tiêu theo danh mục"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#f1f5f9"
          strokeWidth={stroke}
        />
        {segments.map(({ item, length, offset }) => {
          const isActive = activeCategory === item.category;
          const isDimmed = activeCategory !== null && !isActive;
          return (
            <circle
              key={item.category}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={item.style.hex}
              strokeWidth={isActive ? stroke + 4 : stroke}
              strokeDasharray={`${Math.max(length - (segments.length > 1 ? 2 : 0), 0)} ${circumference}`}
              strokeDashoffset={offset}
              className="cursor-pointer transition-all duration-150"
              style={{ opacity: isDimmed ? 0.25 : 1 }}
              onMouseEnter={() => onHover(item.category)}
              onMouseLeave={() => onHover(null)}
              onClick={() => onSelect(item.category)}
            >
              <title>
                {item.label}: {currencyFormat.format(item.amount)} ({item.pct.toFixed(1)}%)
              </title>
            </circle>
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        {activeItem ? (
          <>
            <span className="max-w-full truncate text-xs font-medium text-slate-600">
              {activeItem.label}
            </span>
            <span className="mt-0.5 text-base font-bold tabular-nums text-slate-900">
              {formatCompactVnd(activeItem.amount)}
            </span>
            <span className="text-xs font-semibold tabular-nums text-indigo-700">
              {activeItem.pct.toFixed(1)}%
            </span>
          </>
        ) : (
          <>
            <span className="text-xs font-medium text-slate-600">Tổng chi</span>
            <span className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">
              {formatCompactVnd(total)}
            </span>
            <span className="text-xs text-slate-500">
              {segments.length} danh mục
            </span>
          </>
        )}
      </div>
    </div>
  );
}

export function ExpensesDashboard({
  month,
  monthLabel,
  categories,
  currentExpenses,
  allExpenses,
  loading,
  loadFailed,
  busy,
  formOpen,
  onRetry,
  onSelectMonth,
  onSelectCategory,
  onEdit,
  onAddNew,
  onOpenList,
}: ExpensesDashboardProps) {
  const [hoveredCategory, setHoveredCategory] = useState<ExpenseCategory | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const today = localDate(new Date());
  const currentCalendarMonth = today.slice(0, 7);
  const isCurrentMonth = month === currentCalendarMonth;
  const totalDaysInMonth = getDaysInMonth(month);
  const elapsedDays = isCurrentMonth ? Number(today.slice(8, 10)) : totalDaysInMonth;

  const stats = useMemo(() => {
    const total = currentExpenses.reduce((sum, e) => sum + e.amount, 0);
    const prevMonth = shiftMonth(month, -1);
    const prevExpenses =
      prevMonth >= '1900-01'
        ? allExpenses.filter((e) => e.spent_on.slice(0, 7) === prevMonth)
        : [];
    const prevTotal = prevExpenses.reduce((sum, e) => sum + e.amount, 0);
    const diff = total - prevTotal;
    const diffPct = prevTotal > 0 ? (diff / prevTotal) * 100 : null;

    const avgPerDay = elapsedDays > 0 ? Math.round(total / elapsedDays) : 0;
    const avgPerTx = currentExpenses.length > 0 ? Math.round(total / currentExpenses.length) : 0;

    let maxExpense: Expense | null = null;
    const catTotals = new Map<string, { amount: number; count: number }>();
    for (const cat of categories) {
      catTotals.set(cat.key, { amount: 0, count: 0 });
    }
    const dayTotals = new Map<string, { total: number; count: number }>();

    for (const expense of currentExpenses) {
      if (!maxExpense || expense.amount > maxExpense.amount) {
        maxExpense = expense;
      }
      const catEntry = catTotals.get(expense.category) ?? { amount: 0, count: 0 };
      catEntry.amount += expense.amount;
      catEntry.count += 1;
      catTotals.set(expense.category, catEntry);

      const dayEntry = dayTotals.get(expense.spent_on) ?? { total: 0, count: 0 };
      dayEntry.total += expense.amount;
      dayEntry.count += 1;
      dayTotals.set(expense.spent_on, dayEntry);
    }

    const categorySummaries: CategorySummary[] = Array.from(catTotals.entries())
      .map(([categoryKey, entry]) => {
        const info = resolveCategory(categories, categoryKey);
        return {
          category: categoryKey,
          label: info.label,
          style: info.style,
          amount: entry.amount,
          count: entry.count,
          pct: total > 0 ? (entry.amount / total) * 100 : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount);

    const days: DayPoint[] = Array.from({ length: totalDaysInMonth }, (_, idx) => {
      const day = idx + 1;
      const date = `${month}-${String(day).padStart(2, '0')}`;
      const entry = dayTotals.get(date);
      return { day, date, total: entry?.total ?? 0, count: entry?.count ?? 0 };
    });

    const maxDaily = days.reduce((max, d) => Math.max(max, d.total), 0);
    const peakDay = maxDaily > 0 ? days.find((d) => d.total === maxDaily) ?? null : null;
    const activeDays = dayTotals.size;

    const topExpenses = [...currentExpenses]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
    const recentExpenses = currentExpenses.slice(0, 5);

    const monthTotals = new Map<string, { total: number; count: number }>();
    for (const expense of allExpenses) {
      const key = expense.spent_on.slice(0, 7);
      const entry = monthTotals.get(key) ?? { total: 0, count: 0 };
      entry.total += expense.amount;
      entry.count += 1;
      monthTotals.set(key, entry);
    }

    const trend: TrendPoint[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const m = shiftMonth(month, -i);
      if (m < '1900-01') continue;
      const dateObj = new Date(`${m}-01T00:00:00`);
      const entry = monthTotals.get(m);
      trend.push({
        month: m,
        shortLabel: shortMonthFormat.format(dateObj),
        fullLabel: fullMonthFormat.format(dateObj),
        total: entry?.total ?? 0,
        count: entry?.count ?? 0,
      });
    }

    const maxTrend = trend.reduce((max, point) => Math.max(max, point.total), 0);
    const trendSum = trend.reduce((sum, point) => sum + point.total, 0);
    const trendAvg = trend.length > 0 ? Math.round(trendSum / trend.length) : 0;

    return {
      total,
      prevTotal,
      diff,
      diffPct,
      avgPerDay,
      avgPerTx,
      maxExpense,
      categories: categorySummaries,
      days,
      maxDaily,
      peakDay,
      activeDays,
      topExpenses,
      recentExpenses,
      trend,
      maxTrend,
      trendAvg,
    };
  }, [allExpenses, categories, currentExpenses, elapsedDays, month, totalDaysInMonth]);

  const focusedDay = useMemo(() => {
    if (selectedDay !== null) {
      return stats.days.find((d) => d.day === selectedDay) ?? null;
    }
    return stats.peakDay;
  }, [selectedDay, stats.days, stats.peakDay]);

  if (loading) {
    return (
      <div className="space-y-4" role="status" aria-label="Đang tải thống kê chi tiêu">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[112px] animate-pulse rounded-2xl border border-slate-200 bg-white p-5">
              <div className="h-3 w-24 rounded bg-slate-200" />
              <div className="mt-4 h-7 w-32 rounded bg-slate-200" />
              <div className="mt-3 h-3 w-20 rounded bg-slate-100" />
            </div>
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
        <div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-8 text-center">
        <p role="alert" className="text-sm font-medium text-rose-800">
          Không tải được dữ liệu thống kê chi tiêu.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-10 items-center justify-center rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40"
        >
          Thử lại
        </button>
      </div>
    );
  }

  const trendAvgPct = stats.maxTrend > 0 ? Math.min((stats.trendAvg / stats.maxTrend) * 100, 100) : 0;

  return (
    <div className="space-y-4">
      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Primary KPI: Month total */}
        <div className="rounded-2xl border border-slate-900 bg-slate-900 p-5 text-white">
          <p className="text-xs font-medium text-slate-300">Tổng chi {monthLabel}</p>
          <p className="mt-2 break-words text-2xl font-bold tabular-nums tracking-tight text-white">
            {currencyFormat.format(stats.total)}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-300">
            {stats.diffPct !== null ? (
              <>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold tabular-nums ${
                    stats.diff > 0
                      ? 'bg-rose-500/20 text-rose-200'
                      : stats.diff < 0
                      ? 'bg-emerald-500/20 text-emerald-200'
                      : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  {stats.diff > 0 && <TrendingUp className="h-3 w-3" aria-hidden="true" />}
                  {stats.diff < 0 && <TrendingDown className="h-3 w-3" aria-hidden="true" />}
                  {stats.diff === 0
                    ? 'Không đổi'
                    : `${stats.diff > 0 ? '+' : ''}${stats.diffPct.toFixed(1)}%`}
                </span>
                <span>so với tháng trước</span>
              </>
            ) : (
              <span className="text-slate-300">
                {stats.total > 0 ? 'Tháng trước chưa có số liệu' : 'Chưa phát sinh chi tiêu'}
              </span>
            )}
          </div>
        </div>

        {/* Daily Average */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-600">Trung bình mỗi ngày</p>
          <p className="mt-2 break-words text-2xl font-bold tabular-nums tracking-tight text-slate-900">
            {currencyFormat.format(stats.avgPerDay)}
          </p>
          <p className="mt-2.5 text-xs text-slate-500">
            {elapsedDays} ngày{isCurrentMonth ? ' đã qua' : ''} · {stats.activeDays} ngày có chi
          </p>
        </div>

        {/* Transaction Count */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-600">Số khoản chi</p>
          <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-slate-900">
            {currentExpenses.length}
          </p>
          <p className="mt-2.5 text-xs text-slate-500">
            {currentExpenses.length > 0 ? (
              <>
                Trung bình{' '}
                <span className="font-medium tabular-nums text-slate-700">
                  {formatCompactVnd(stats.avgPerTx)}
                </span>
                /khoản
              </>
            ) : (
              'Chưa có giao dịch'
            )}
          </p>
        </div>

        {/* Largest Expense */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-600">Khoản chi lớn nhất</p>
          <p className="mt-2 break-words text-2xl font-bold tabular-nums tracking-tight text-slate-900">
            {stats.maxExpense ? currencyFormat.format(stats.maxExpense.amount) : '—'}
          </p>
          <p className="mt-2.5 truncate text-xs text-slate-500">
            {stats.maxExpense
              ? `${resolveCategory(categories, stats.maxExpense.category).label} · ${dateFormat.format(
                  new Date(stats.maxExpense.spent_on + 'T00:00:00'),
                )}`
              : 'Chưa có dữ liệu'}
          </p>
        </div>
      </div>

      {/* Category Breakdown + 6-Month Trend */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Category breakdown */}
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Phân bổ theo danh mục</h2>
            {stats.total > 0 && (
              <span className="text-xs text-slate-500">Chọn để lọc</span>
            )}
          </div>

          {stats.total === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 py-10 text-center">
              <p className="text-sm text-slate-600">Tháng này chưa có khoản chi nào.</p>
              {!formOpen && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onAddNew}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" /> Thêm khoản chi đầu tiên
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center gap-6 sm:flex-row sm:items-center">
              <CategoryDonut
                items={stats.categories}
                total={stats.total}
                activeCategory={hoveredCategory}
                onHover={setHoveredCategory}
                onSelect={onSelectCategory}
              />

              <ul className="w-full min-w-0 flex-1 space-y-1">
                {stats.categories.map((item) => {
                  const isActive = hoveredCategory === item.category;
                  return (
                    <li key={item.category}>
                      <button
                        type="button"
                        onMouseEnter={() => setHoveredCategory(item.category)}
                        onMouseLeave={() => setHoveredCategory(null)}
                        onFocus={() => setHoveredCategory(item.category)}
                        onBlur={() => setHoveredCategory(null)}
                        onClick={() => onSelectCategory(item.category)}
                        disabled={item.count === 0}
                        className={`w-full rounded-lg px-2 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:cursor-default disabled:opacity-50 ${
                          isActive ? 'bg-slate-100' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.style.dot}`} />
                            <span className="truncate font-medium text-slate-900">{item.label}</span>
                            <span className="shrink-0 tabular-nums text-slate-500">{item.count}</span>
                          </div>
                          <div className="shrink-0 text-right tabular-nums">
                            <span className="font-semibold text-slate-900">
                              {currencyFormat.format(item.amount)}
                            </span>
                            <span className="ml-2 inline-block w-8 text-right text-slate-600">
                              {item.pct.toFixed(0)}%
                            </span>
                          </div>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${item.style.bar}`}
                            style={{ width: `${item.pct}%` }}
                          />
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        {/* 6-month trend */}
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Xu hướng 6 tháng</h2>
            <span className="text-xs text-slate-600">
              TB{' '}
              <span className="font-semibold tabular-nums text-slate-900">
                {formatCompactVnd(stats.trendAvg)}
              </span>
              /tháng
            </span>
          </div>

          <div className="relative flex flex-1 flex-col justify-end pt-5">
            <div className="relative flex h-44 items-end gap-2 sm:gap-3">
              {/* Average dashed reference line */}
              {stats.maxTrend > 0 && stats.trendAvg > 0 && (
                <div
                  className="pointer-events-none absolute inset-x-0 border-t border-dashed border-slate-400"
                  style={{ bottom: `${trendAvgPct}%` }}
                  aria-hidden="true"
                />
              )}

              {stats.trend.map((point) => {
                const isSelected = point.month === month;
                const heightPct =
                  stats.maxTrend > 0 ? Math.max((point.total / stats.maxTrend) * 100, point.total > 0 ? 4 : 1) : 1;

                return (
                  <button
                    key={point.month}
                    type="button"
                    disabled={busy}
                    onClick={() => onSelectMonth(point.month)}
                    aria-label={`${point.fullLabel}: ${currencyFormat.format(point.total)} (${point.count} khoản)`}
                    aria-current={isSelected ? 'true' : undefined}
                    className="group relative flex h-full flex-1 flex-col items-center justify-end gap-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-60"
                  >
                    <span
                      className={`text-[11px] font-semibold tabular-nums transition-colors sm:text-xs ${
                        isSelected
                          ? 'text-indigo-700'
                          : point.total > 0
                          ? 'text-slate-600 group-hover:text-slate-900'
                          : 'text-slate-500'
                      }`}
                    >
                      {point.total > 0 ? formatCompactVnd(point.total) : '0'}
                    </span>

                    <div className="relative flex w-full flex-1 items-end justify-center">
                      <div className="pointer-events-none absolute bottom-full z-10 mb-2 hidden whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-center text-xs text-white shadow-lg group-hover:block group-focus-visible:block">
                        <p className="font-semibold capitalize">{point.fullLabel}</p>
                        <p className="tabular-nums text-slate-200">{currencyFormat.format(point.total)}</p>
                        <p className="text-[11px] text-slate-300">{point.count} khoản chi</p>
                      </div>

                      <div
                        className={`w-full max-w-[40px] rounded-t-md transition-colors duration-150 ${
                          isSelected
                            ? 'bg-indigo-600'
                            : point.total > 0
                            ? 'bg-slate-200 group-hover:bg-indigo-300'
                            : 'h-[2px] bg-slate-200'
                        }`}
                        style={{ height: point.total > 0 ? `${heightPct}%` : '2px' }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-2 flex gap-2 border-t border-slate-100 pt-2 sm:gap-3">
              {stats.trend.map((point) => {
                const isSelected = point.month === month;
                return (
                  <button
                    key={point.month}
                    type="button"
                    disabled={busy}
                    onClick={() => onSelectMonth(point.month)}
                    className={`flex-1 truncate rounded py-0.5 text-center text-xs capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${
                      isSelected
                        ? 'font-semibold text-indigo-700'
                        : 'font-medium text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {point.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-4 border-t border-dashed border-slate-400" aria-hidden="true" />
              Trung bình 6 tháng
            </span>
            <span>Bấm cột để chuyển tháng</span>
          </div>
        </section>
      </div>

      {/* Daily Spending Chart */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Chi tiêu theo ngày</h2>

          {focusedDay && focusedDay.total > 0 ? (
            <p className="text-xs text-slate-600">
              <span>
                {selectedDay !== null ? `Ngày ${focusedDay.day}` : 'Cao nhất'}:
              </span>{' '}
              <span className="font-semibold tabular-nums text-slate-900">
                {currencyFormat.format(focusedDay.total)}
              </span>{' '}
              <span className="tabular-nums">
                ({dateFormat.format(new Date(focusedDay.date + 'T00:00:00'))} · {focusedDay.count} khoản)
              </span>
            </p>
          ) : (
            <span className="text-xs text-slate-500">Chưa có chi tiêu trong tháng</span>
          )}
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="min-w-[480px]">
            <div className="flex h-36 items-end gap-1">
              {stats.days.map((d) => {
                const isToday = d.date === today;
                const isPeak = stats.peakDay?.day === d.day && d.total > 0;
                const isFocused = focusedDay?.day === d.day && d.total > 0;
                const heightPct =
                  stats.maxDaily > 0 ? Math.max((d.total / stats.maxDaily) * 100, d.total > 0 ? 6 : 1) : 1;

                return (
                  <button
                    key={d.date}
                    type="button"
                    onMouseEnter={() => setSelectedDay(d.day)}
                    onFocus={() => setSelectedDay(d.day)}
                    onMouseLeave={() => setSelectedDay(null)}
                    onClick={() => setSelectedDay(selectedDay === d.day ? null : d.day)}
                    aria-label={`Ngày ${d.day}: ${currencyFormat.format(d.total)} (${d.count} khoản)`}
                    className="flex h-full flex-1 flex-col items-center justify-end rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
                  >
                    <div
                      className={`w-full rounded-t-sm transition-colors duration-150 ${
                        isFocused
                          ? 'bg-slate-900'
                          : isPeak
                          ? 'bg-indigo-600'
                          : d.total > 0
                          ? isToday
                            ? 'bg-indigo-500'
                            : 'bg-indigo-200 hover:bg-indigo-400'
                          : 'bg-slate-200/70'
                      }`}
                      style={{ height: d.total > 0 ? `${heightPct}%` : '2px' }}
                    />
                  </button>
                );
              })}
            </div>
            <div className="mt-1.5 flex gap-1 border-t border-slate-100 pt-1.5">
              {stats.days.map((d) => {
                const isToday = d.date === today;
                const showLabel =
                  d.day === 1 || d.day % 5 === 0 || d.day === totalDaysInMonth || isToday;
                return (
                  <div
                    key={d.date}
                    className={`flex-1 text-center text-[11px] tabular-nums ${
                      isToday
                        ? 'font-semibold text-indigo-700'
                        : selectedDay === d.day
                        ? 'font-semibold text-slate-900'
                        : 'text-slate-600'
                    }`}
                  >
                    {showLabel ? d.day : ''}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Row: Top 5 & Recent 5 */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Top Expenses */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Top 5 khoản chi lớn nhất</h2>
            <span className="text-xs text-slate-600">{monthLabel}</span>
          </div>

          {stats.topExpenses.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-600">Chưa có khoản chi.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {stats.topExpenses.map((expense, idx) => {
                const share = stats.total > 0 ? (expense.amount / stats.total) * 100 : 0;
                const info = resolveCategory(categories, expense.category);
                return (
                  <li key={expense.id} className="flex items-center gap-3 py-2.5">
                    <span className="w-4 shrink-0 text-center text-xs font-semibold tabular-nums text-slate-500">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {expense.note || info.label}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`h-2 w-2 rounded-full ${info.style.dot}`} />
                          {info.label}
                        </span>
                        <time dateTime={expense.spent_on}>
                          {dateFormat.format(new Date(expense.spent_on + 'T00:00:00'))}
                        </time>
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className="text-sm font-semibold text-slate-900">
                        {currencyFormat.format(expense.amount)}
                      </p>
                      <p className="text-[11px] text-slate-600">{share.toFixed(1)}%</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Recent Expenses */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Giao dịch gần đây</h2>
            <button
              type="button"
              onClick={onOpenList}
              className="inline-flex items-center gap-1 rounded text-xs font-semibold text-indigo-700 hover:text-indigo-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
            >
              Xem tất cả <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {stats.recentExpenses.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-600">Chưa có khoản chi.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {stats.recentExpenses.map((expense) => {
                const Icon = getCategoryIcon(expense.category);
                const info = resolveCategory(categories, expense.category);
                return (
                  <li key={expense.id} className="flex items-center gap-3 py-2.5">
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${info.style.badge}`}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {expense.note || info.label}
                      </p>
                      <p className="text-xs text-slate-600">
                        {info.label} ·{' '}
                        <time dateTime={expense.spent_on}>
                          {dateFormat.format(new Date(expense.spent_on + 'T00:00:00'))}
                        </time>
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">
                      {currencyFormat.format(expense.amount)}
                    </p>
                    <button
                      type="button"
                      disabled={busy || formOpen}
                      onClick={() => onEdit(expense)}
                      aria-label="Sửa khoản chi"
                      title="Sửa khoản chi"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-40"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
