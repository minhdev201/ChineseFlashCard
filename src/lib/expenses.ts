import { supabase } from '@/lib/supabase';

export const expenseCategories = {
  food: 'Ăn uống',
  transport: 'Đi lại',
  shopping: 'Mua sắm',
  bills: 'Hóa đơn',
  other: 'Khác',
};

export const maxExpenseAmount = 2_147_483_647;
export const maxExpenseNoteLength = 200;

export type ExpenseCategory = keyof typeof expenseCategories;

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

export async function listExpenses(userId: string, month: string, signal: AbortSignal) {
  const pageSize = 200;
  const expenses: Expense[] = [];
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = localDate(new Date(year, monthNumber, 0));

  for (let offset = 0; ; offset += pageSize) {
    const { data, error, count } = await supabase
      .from('expenses')
      .select('id, amount, spent_on, category, note', { count: 'exact' })
      .eq('user_id', userId)
      .gte('spent_on', `${month}-01`)
      .lte('spent_on', lastDay)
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
