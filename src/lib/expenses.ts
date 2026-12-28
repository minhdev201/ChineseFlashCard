import { supabase } from '@/lib/supabase';

export const expenseCategories: Record<string, string> = {
  food: 'Ăn uống',
  transport: 'Đi lại',
  shopping: 'Mua sắm',
  bills: 'Hóa đơn',
  other: 'Khác',
};

export const maxExpenseAmount = 2_147_483_647;
export const maxExpenseNoteLength = 200;
export const maxCategoryLabelLength = 40;

export type ExpenseCategory = string;

export type CategoryColorKey =
  | 'orange'
  | 'sky'
  | 'pink'
  | 'indigo'
  | 'emerald'
  | 'amber'
  | 'violet'
  | 'rose'
  | 'teal'
  | 'slate';

export interface CategoryColorStyle {
  label: string;
  hex: string;
  bar: string;
  badge: string;
  dot: string;
  swatch: string;
}

export const categoryColorPalette: Record<CategoryColorKey, CategoryColorStyle> = {
  orange: {
    label: 'Cam',
    hex: '#f97316',
    bar: 'bg-orange-500',
    badge: 'bg-orange-50 text-orange-700 border-orange-200',
    dot: 'bg-orange-500',
    swatch: 'bg-orange-500 ring-orange-300',
  },
  sky: {
    label: 'Xanh dương',
    hex: '#0ea5e9',
    bar: 'bg-sky-500',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
    dot: 'bg-sky-500',
    swatch: 'bg-sky-500 ring-sky-300',
  },
  pink: {
    label: 'Hồng',
    hex: '#ec4899',
    bar: 'bg-pink-500',
    badge: 'bg-pink-50 text-pink-700 border-pink-200',
    dot: 'bg-pink-500',
    swatch: 'bg-pink-500 ring-pink-300',
  },
  indigo: {
    label: 'Tím than',
    hex: '#6366f1',
    bar: 'bg-indigo-500',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dot: 'bg-indigo-500',
    swatch: 'bg-indigo-500 ring-indigo-300',
  },
  emerald: {
    label: 'Xanh lá',
    hex: '#10b981',
    bar: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
    swatch: 'bg-emerald-500 ring-emerald-300',
  },
  amber: {
    label: 'Vàng cam',
    hex: '#f59e0b',
    bar: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
    swatch: 'bg-amber-500 ring-amber-300',
  },
  violet: {
    label: 'Tím',
    hex: '#8b5cf6',
    bar: 'bg-violet-500',
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
    dot: 'bg-violet-500',
    swatch: 'bg-violet-500 ring-violet-300',
  },
  rose: {
    label: 'Đỏ hồng',
    hex: '#f43f5e',
    bar: 'bg-rose-500',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
    swatch: 'bg-rose-500 ring-rose-300',
  },
  teal: {
    label: 'Xanh ngọc',
    hex: '#14b8a6',
    bar: 'bg-teal-500',
    badge: 'bg-teal-50 text-teal-700 border-teal-200',
    dot: 'bg-teal-500',
    swatch: 'bg-teal-500 ring-teal-300',
  },
  slate: {
    label: 'Xám',
    hex: '#64748b',
    bar: 'bg-slate-500',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-500',
    swatch: 'bg-slate-500 ring-slate-300',
  },
};

export const categoryColorKeys = Object.keys(categoryColorPalette) as CategoryColorKey[];

export interface ExpenseCategoryItem {
  id: string;
  key: string;
  label: string;
  color: CategoryColorKey;
  sort_order: number;
}

export const defaultExpenseCategories: Omit<ExpenseCategoryItem, 'id'>[] = [
  { key: 'food', label: 'Ăn uống', color: 'orange', sort_order: 0 },
  { key: 'transport', label: 'Đi lại', color: 'sky', sort_order: 1 },
  { key: 'shopping', label: 'Mua sắm', color: 'pink', sort_order: 2 },
  { key: 'bills', label: 'Hóa đơn', color: 'indigo', sort_order: 3 },
  { key: 'other', label: 'Khác', color: 'slate', sort_order: 4 },
];

export const expenseCategoryColors: Record<string, CategoryColorStyle> = {
  food: categoryColorPalette.orange,
  transport: categoryColorPalette.sky,
  shopping: categoryColorPalette.pink,
  bills: categoryColorPalette.indigo,
  other: categoryColorPalette.slate,
};

export function resolveCategory(
  categories: ExpenseCategoryItem[],
  key: string,
): { key: string; label: string; color: CategoryColorKey; style: CategoryColorStyle } {
  const found = categories.find((cat) => cat.key === key);
  if (found) {
    const style = categoryColorPalette[found.color] ?? categoryColorPalette.slate;
    return { key: found.key, label: found.label, color: found.color, style };
  }
  const fallbackLabel = expenseCategories[key] ?? key;
  const fallbackStyle = expenseCategoryColors[key] ?? categoryColorPalette.slate;
  return { key, label: fallbackLabel, color: 'slate', style: fallbackStyle };
}

export function createCategoryKey(label: string): string {
  const slug = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${slug || 'cat'}_${suffix}`;
}

export const currencyFormat = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
});

export function formatCompactVnd(amount: number): string {
  if (amount <= 0) return '0';
  if (amount >= 1_000_000_000) {
    const value = amount / 1_000_000_000;
    return `${value.toLocaleString('vi-VN', { maximumFractionDigits: value >= 10 ? 0 : 1 })} tỷ`;
  }
  if (amount >= 1_000_000) {
    const value = amount / 1_000_000;
    return `${value.toLocaleString('vi-VN', { maximumFractionDigits: value >= 10 ? 0 : 1 })}tr`;
  }
  if (amount >= 1_000) {
    const value = amount / 1_000;
    return `${value.toLocaleString('vi-VN', { maximumFractionDigits: 0 })}k`;
  }
  return `${amount}`;
}

export interface ExpenseInput {
  amount: number;
  spent_on: string;
  category: ExpenseCategory;
  note: string | null;
}

export interface Expense extends ExpenseInput {
  id: string;
}

export function localDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function shiftMonth(month: string, offset: number) {
  const [year, monthNumber] = month.split('-').map(Number);
  return localDate(new Date(year, monthNumber - 1 + offset, 1)).slice(0, 7);
}

export function clampMonth(month: string): string {
  if (month < '1900-01') return '1900-01';
  if (month > '9999-12') return '9999-12';
  return month;
}

export function getDaysInMonth(month: string): number {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(year, monthNumber, 0).getDate();
}

export function getMonthLastDay(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  return localDate(new Date(year, monthNumber, 0));
}

export async function listExpensesInRange(
  userId: string,
  startDate: string,
  endDate: string,
  signal: AbortSignal,
) {
  const pageSize = 200;
  const expenses: Expense[] = [];

  for (let offset = 0; ; offset += pageSize) {
    const { data, error, count } = await supabase
      .from('expenses')
      .select('id, amount, spent_on, category, note', { count: 'exact' })
      .eq('user_id', userId)
      .gte('spent_on', startDate)
      .lte('spent_on', endDate)
      .order('spent_on', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + pageSize - 1)
      .abortSignal(signal)
      .returns<Expense[]>();

    if (error) throw error;
    expenses.push(...data);
    if (data.length === 0 || expenses.length >= (count ?? Infinity)) return expenses;
  }
}

export async function listExpenses(userId: string, month: string, signal: AbortSignal) {
  return listExpensesInRange(userId, `${month}-01`, getMonthLastDay(month), signal);
}

export async function saveExpense(userId: string, input: ExpenseInput, id?: string) {
  const table = supabase.from('expenses');
  const query = id
    ? table.update(input).eq('id', id).eq('user_id', userId)
    : table.insert({ ...input, user_id: userId });
  const { error } = await query.select('id').single();
  if (error) throw error;
}

export async function deleteExpense(userId: string, id: string) {
  const { error } = await supabase
    .from('expenses')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function listExpenseCategories(
  userId: string,
  signal: AbortSignal,
): Promise<ExpenseCategoryItem[]> {
  const { data, error } = await supabase
    .from('expense_categories')
    .select('id, key, label, color, sort_order')
    .eq('user_id', userId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })
    .abortSignal(signal)
    .returns<ExpenseCategoryItem[]>();

  if (error) throw error;
  if (data.length > 0) return data;

  const seedRows = defaultExpenseCategories.map((item) => ({
    ...item,
    user_id: userId,
  }));
  const { error: seedError } = await supabase
    .from('expense_categories')
    .upsert(seedRows, { onConflict: 'user_id,key', ignoreDuplicates: true });
  if (seedError) throw seedError;

  const { data: seeded, error: reloadError } = await supabase
    .from('expense_categories')
    .select('id, key, label, color, sort_order')
    .eq('user_id', userId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })
    .abortSignal(signal)
    .returns<ExpenseCategoryItem[]>();

  if (reloadError) throw reloadError;
  return seeded;
}

export async function createExpenseCategory(
  userId: string,
  label: string,
  color: CategoryColorKey,
  sortOrder: number,
): Promise<ExpenseCategoryItem> {
  const trimmed = label.trim();
  const key = createCategoryKey(trimmed);
  const { data, error } = await supabase
    .from('expense_categories')
    .insert({ user_id: userId, key, label: trimmed, color, sort_order: sortOrder })
    .select('id, key, label, color, sort_order')
    .single<ExpenseCategoryItem>();

  if (error) throw error;
  return data;
}

export async function updateExpenseCategory(
  userId: string,
  id: string,
  input: { label: string; color: CategoryColorKey },
): Promise<ExpenseCategoryItem> {
  const { data, error } = await supabase
    .from('expense_categories')
    .update({ label: input.label.trim(), color: input.color })
    .eq('id', id)
    .eq('user_id', userId)
    .select('id, key, label, color, sort_order')
    .single<ExpenseCategoryItem>();

  if (error) throw error;
  return data;
}

export async function countExpensesByCategory(
  userId: string,
  categoryKey: string,
): Promise<number> {
  const { count, error } = await supabase
    .from('expenses')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('category', categoryKey);

  if (error) throw error;
  return count ?? 0;
}

export async function deleteExpenseCategory(
  userId: string,
  category: ExpenseCategoryItem,
  reassignToKey?: string,
): Promise<void> {
  if (reassignToKey) {
    const { error: moveError } = await supabase
      .from('expenses')
      .update({ category: reassignToKey })
      .eq('user_id', userId)
      .eq('category', category.key);
    if (moveError) throw moveError;
  }

  const { error } = await supabase
    .from('expense_categories')
    .delete()
    .eq('id', category.id)
    .eq('user_id', userId);
  if (error) throw error;
}
