import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  deleteExpense,
  expenseCategories,
  listExpenses,
  localDate,
  maxExpenseAmount,
  maxExpenseNoteLength,
  saveExpense,
  shiftMonth,
  type Expense,
  type ExpenseCategory,
} from '@/lib/expenses';

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const monthFormat = new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' });
const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short' });
const fieldClass = 'min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200';
const iconButton = 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-slate-100 disabled:opacity-50';
const primaryButton = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50';

interface ExpenseForm {
  id?: string;
  amount: string;
  date: string;
  category: ExpenseCategory;
  note: string;
}

export function ExpensesTab({ userId }: { userId: string }) {
  const [month, setMonth] = useState(() => localDate(new Date()).slice(0, 7));
  const [expenses, setExpenses] = useState<Expense[]>([]);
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
    listExpenses(userId, month, controller.signal).then(
      (rows) => {
        if (controller.signal.aborted) return;
        setExpenses(rows);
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
    setMonth(nextMonth);
    setRevision((value) => value + 1);
  }

  function openForm(expense?: Expense) {
    setMessage('');
    const today = localDate(new Date());
    setForm(expense ? {
      id: expense.id,
      amount: String(expense.amount),
      date: expense.spent_on,
      category: expense.category,
      note: expense.note ?? '',
    } : {
      amount: '',
      date: today,
      category: 'food',
      note: '',
    });
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || busy) return;
    const amount = Number(form.amount);
    if (!/^[0-9]+$/.test(form.amount) || amount < 1 || amount > maxExpenseAmount) {
      setMessage('Nhập số tiền nguyên từ 1 đến ' + currency.format(maxExpenseAmount) + '.');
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
    if (busy || !window.confirm('Xóa khoản chi ' + currency.format(expense.amount) + '?')) return;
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

  const total = expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const monthLabel = monthFormat.format(new Date(month + '-01T00:00:00'));

  return (
    <section className="mx-auto w-full max-w-3xl space-y-4 p-2 sm:p-0" aria-labelledby="expenses-heading">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 id="expenses-heading" className="text-2xl font-bold text-slate-900">Chi tiêu</h1>
        {!form && (
          <button type="button" className={primaryButton} disabled={busy} onClick={() => openForm()}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Thêm khoản chi
          </button>
        )}
      </div>

      <div className="space-y-2 border-b border-slate-200 pb-4">
        <div className="flex items-center justify-between gap-2 sm:max-w-64">
          <button type="button" className={iconButton} aria-label="Tháng trước" title="Tháng trước"
            disabled={busy || month === '1900-01'} onClick={() => refresh(shiftMonth(month, -1))}>
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="text-center font-medium text-slate-700" aria-live="polite">{monthLabel}</span>
          <button type="button" className={iconButton} aria-label="Tháng sau" title="Tháng sau"
            disabled={busy || month === '9999-12'} onClick={() => refresh(shiftMonth(month, 1))}>
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="px-1" aria-live="polite">
          <p className="text-sm text-slate-600">Tổng chi trong tháng</p>
          <p className="break-words text-xl font-semibold tabular-nums text-slate-900 sm:text-2xl">
            {loading || loadFailed ? '—' : currency.format(total)}
          </p>
        </div>
      </div>

      {form && (
        <form onSubmit={handleSave} className="space-y-3 rounded-lg border border-slate-200 bg-white p-3 sm:p-4">
          <h2 className="font-semibold text-slate-900">{form.id ? 'Sửa khoản chi' : 'Thêm khoản chi'}</h2>
          <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2" disabled={busy}>
            <label className="min-w-0 space-y-1 text-sm font-medium text-slate-700">
              <span>Số tiền (VND)</span>
              <input ref={amountField} className={fieldClass} inputMode="numeric" required maxLength={10}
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
                onChange={(event) => setForm({ ...form, category: event.target.value as ExpenseCategory })}>
                {Object.entries(expenseCategories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <label className="min-w-0 space-y-1 text-sm font-medium text-slate-700">
              <span>Ghi chú (tùy chọn)</span>
              <textarea className={fieldClass} rows={2} maxLength={maxExpenseNoteLength}
                value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} />
            </label>
          </fieldset>
          {message && <p role="alert" className="text-sm text-rose-700">{message}</p>}
          <div className="flex flex-wrap gap-2">
            <button className={primaryButton} type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu khoản chi'}</button>
            <button type="button" className="min-h-11 rounded-lg px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
              disabled={busy} onClick={() => { setForm(null); setMessage(''); }}>
              Hủy
            </button>
          </div>
        </form>
      )}

      <div aria-busy={loading}>
        {!form && message && <p role="alert" className="mb-3 text-sm text-rose-700">{message}</p>}
        {loading && <p role="status" className="p-2 text-sm text-slate-600">Đang tải khoản chi…</p>}
        {loadFailed && (
          <div className="flex flex-wrap items-center gap-2 p-2">
            <p role="alert" className="text-sm text-rose-700">Không tải được khoản chi.</p>
            <button type="button" onClick={() => refresh()} className="min-h-11 px-2 text-sm font-semibold text-indigo-700">
              Thử lại
            </button>
          </div>
        )}
        {!loading && !loadFailed && (
          expenses.length === 0 ? <p className="p-2 text-sm text-slate-600">Tháng này chưa có khoản chi.</p> : (
            <ul className="divide-y divide-slate-200">
              {expenses.map((expense) => (
                <li key={expense.id} className="flex items-start justify-between gap-1 py-3 sm:gap-4">
                  <div className="min-w-0 break-words">
                    <p className="font-semibold text-slate-900">{currency.format(expense.amount)}</p>
                    <p className="text-sm text-slate-600">
                      {expenseCategories[expense.category]} · <time dateTime={expense.spent_on}>
                        {dateFormat.format(new Date(expense.spent_on + 'T00:00:00'))}
                      </time>
                    </p>
                    {expense.note && <p className="whitespace-pre-wrap text-sm text-slate-700">{expense.note}</p>}
                  </div>
                  <div className="flex shrink-0">
                    <button type="button" className={iconButton + ' text-slate-700'} disabled={busy || !!form}
                      aria-label="Sửa khoản chi" title="Sửa khoản chi" onClick={() => openForm(expense)}>
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button type="button" className={iconButton + ' text-rose-700'} disabled={busy || !!form}
                      aria-label="Xóa khoản chi" title="Xóa khoản chi" onClick={() => void handleDelete(expense)}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )
        )}
      </div>
    </section>
  );
}
