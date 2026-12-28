import { useEffect, useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Tags, Trash2, X } from 'lucide-react';
import {
  categoryColorKeys,
  categoryColorPalette,
  countExpensesByCategory,
  createExpenseCategory,
  deleteExpenseCategory,
  maxCategoryLabelLength,
  updateExpenseCategory,
  type CategoryColorKey,
  type ExpenseCategoryItem,
} from '@/lib/expenses';

interface ExpenseCategoriesManagerProps {
  userId: string;
  categories: ExpenseCategoryItem[];
  onClose: () => void;
  onChanged: (options?: { deletedKey?: string; refreshExpenses?: boolean }) => void;
}

interface PendingDelete {
  category: ExpenseCategoryItem;
  usageCount: number;
  targetKey: string;
}

function ColorPicker({
  value,
  onChange,
  disabled,
}: {
  value: CategoryColorKey;
  onChange: (color: CategoryColorKey) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Chọn màu danh mục">
      {categoryColorKeys.map((key) => {
        const style = categoryColorPalette[key];
        const selected = value === key;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={style.label}
            title={style.label}
            disabled={disabled}
            onClick={() => onChange(key)}
            className={`flex h-6 w-6 items-center justify-center rounded-full transition-transform disabled:opacity-50 ${
              style.swatch
            } ${selected ? 'scale-110 ring-2 ring-offset-2' : 'opacity-80 hover:opacity-100'}`}
          >
            {selected && <Check className="h-3.5 w-3.5 text-white" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

function pickDefaultColor(categories: ExpenseCategoryItem[]): CategoryColorKey {
  const used = new Set(categories.map((c) => c.color));
  return categoryColorKeys.find((key) => !used.has(key)) ?? 'emerald';
}

export function ExpenseCategoriesManager({
  userId,
  categories,
  onClose,
  onChanged,
}: ExpenseCategoriesManagerProps) {
  const [newLabel, setNewLabel] = useState('');
  const [newColor, setNewColor] = useState<CategoryColorKey>(() => pickDefaultColor(categories));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editColor, setEditColor] = useState<CategoryColorKey>('slate');
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [checkingDeleteId, setCheckingDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [busy, onClose]);

  function hasDuplicateLabel(label: string, excludeId?: string) {
    const normalized = label.trim().toLowerCase();
    return categories.some(
      (cat) => cat.id !== excludeId && cat.label.trim().toLowerCase() === normalized,
    );
  }

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const trimmed = newLabel.trim();
    if (!trimmed) {
      setError('Vui lòng nhập tên danh mục.');
      return;
    }
    if (trimmed.length > maxCategoryLabelLength) {
      setError(`Tên danh mục tối đa ${maxCategoryLabelLength} ký tự.`);
      return;
    }
    if (hasDuplicateLabel(trimmed)) {
      setError('Tên danh mục này đã tồn tại.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const maxOrder = categories.reduce((max, c) => Math.max(max, c.sort_order), -1);
      const created = await createExpenseCategory(userId, trimmed, newColor, maxOrder + 1);
      setNewLabel('');
      setNewColor(pickDefaultColor([...categories, created]));
      onChanged();
    } catch (err) {
      const code = (err as { code?: string })?.code;
      setError(
        code === '23505'
          ? 'Tên danh mục này đã tồn tại.'
          : 'Không thêm được danh mục. Vui lòng thử lại.',
      );
    } finally {
      setBusy(false);
    }
  }

  function startEdit(cat: ExpenseCategoryItem) {
    setError('');
    setPendingDelete(null);
    setEditingId(cat.id);
    setEditLabel(cat.label);
    setEditColor(cat.color);
  }

  async function handleSaveEdit(cat: ExpenseCategoryItem) {
    if (busy) return;
    const trimmed = editLabel.trim();
    if (!trimmed) {
      setError('Tên danh mục không được để trống.');
      return;
    }
    if (trimmed.length > maxCategoryLabelLength) {
      setError(`Tên danh mục tối đa ${maxCategoryLabelLength} ký tự.`);
      return;
    }
    if (hasDuplicateLabel(trimmed, cat.id)) {
      setError('Tên danh mục này đã tồn tại.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      await updateExpenseCategory(userId, cat.id, { label: trimmed, color: editColor });
      setEditingId(null);
      onChanged();
    } catch (err) {
      const code = (err as { code?: string })?.code;
      setError(
        code === '23505'
          ? 'Tên danh mục này đã tồn tại.'
          : 'Không cập nhật được danh mục. Vui lòng thử lại.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function requestDelete(cat: ExpenseCategoryItem) {
    if (busy || categories.length <= 1) return;
    setError('');
    setEditingId(null);
    setCheckingDeleteId(cat.id);
    try {
      const usageCount = await countExpensesByCategory(userId, cat.key);
      const others = categories.filter((c) => c.id !== cat.id);
      const defaultTarget = others.find((c) => c.key === 'other')?.key ?? others[0].key;
      setPendingDelete({
        category: cat,
        usageCount,
        targetKey: defaultTarget,
      });
    } catch {
      setError('Không kiểm tra được các khoản chi thuộc danh mục này.');
    } finally {
      setCheckingDeleteId(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || busy) return;
    setBusy(true);
    setError('');
    try {
      const { category, usageCount, targetKey } = pendingDelete;
      await deleteExpenseCategory(
        userId,
        category,
        usageCount > 0 ? targetKey : undefined,
      );
      setPendingDelete(null);
      onChanged({
        deletedKey: category.key,
        refreshExpenses: usageCount > 0,
      });
    } catch {
      setError('Không xóa được danh mục. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="categories-dialog-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Tags className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <div>
              <h2 id="categories-dialog-title" className="text-base font-bold text-slate-900">
                Quản lý danh mục
              </h2>
              <p className="text-xs text-slate-600">Thêm, đổi tên, đổi màu hoặc xóa danh mục</p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Đóng quản lý danh mục"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Add Form */}
        <form onSubmit={handleAdd} className="space-y-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4">
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={maxCategoryLabelLength}
              disabled={busy}
              value={newLabel}
              onChange={(event) => {
                setNewLabel(event.target.value);
                if (error) setError('');
              }}
              placeholder="Tên danh mục mới (vd: Cà phê, Học tập...)"
              aria-label="Tên danh mục mới"
              className="min-h-10 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={busy || !newLabel.trim()}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Thêm
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-medium text-slate-600">Màu:</span>
            <ColorPicker value={newColor} onChange={setNewColor} disabled={busy} />
          </div>
          {error && (
            <p role="alert" className="text-xs font-medium text-rose-700">
              {error}
            </p>
          )}
        </form>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-3">
          <p className="mb-1 text-xs font-semibold text-slate-600">
            Hiện có ({categories.length})
          </p>
          <ul className="divide-y divide-slate-100">
              {categories.map((cat) => {
                const palette = categoryColorPalette[cat.color] ?? categoryColorPalette.slate;
                const isEditing = editingId === cat.id;
                const isDeleting = pendingDelete?.category.id === cat.id;
                const isChecking = checkingDeleteId === cat.id;
                const isLast = categories.length <= 1;

                if (isEditing) {
                  return (
                    <li key={cat.id} className="space-y-2.5 bg-indigo-50/40 p-3">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          autoFocus
                          maxLength={maxCategoryLabelLength}
                          disabled={busy}
                          value={editLabel}
                          onChange={(event) => {
                            setEditLabel(event.target.value);
                            if (error) setError('');
                          }}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault();
                              void handleSaveEdit(cat);
                            } else if (event.key === 'Escape') {
                              event.stopPropagation();
                              setEditingId(null);
                              setError('');
                            }
                          }}
                          aria-label={`Sửa tên danh mục ${cat.label}`}
                          className="min-h-9 min-w-0 flex-1 rounded-lg border border-indigo-300 bg-white px-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSaveEdit(cat)}
                          aria-label="Lưu thay đổi"
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setEditingId(null);
                            setError('');
                          }}
                          aria-label="Hủy sửa"
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      <ColorPicker value={editColor} onChange={setEditColor} disabled={busy} />
                    </li>
                  );
                }

                return (
                  <li key={cat.id} className="px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className={`h-3 w-3 shrink-0 rounded-full ${palette.dot}`} />
                        <span className="truncate text-sm font-medium text-slate-900">{cat.label}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          disabled={busy || isChecking}
                          onClick={() => startEdit(cat)}
                          aria-label={`Sửa danh mục ${cat.label}`}
                          title="Sửa danh mục"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={busy || isLast || isChecking}
                          onClick={() => void requestDelete(cat)}
                          aria-label={`Xóa danh mục ${cat.label}`}
                          title={isLast ? 'Cần giữ lại ít nhất 1 danh mục' : 'Xóa danh mục'}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {isDeleting && pendingDelete && (
                      <div className="mt-2.5 space-y-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                        {pendingDelete.usageCount > 0 ? (
                          <>
                            <p>
                              Đang có <strong>{pendingDelete.usageCount}</strong> khoản chi dùng danh mục này.
                              Chọn danh mục thay thế:
                            </p>
                            <select
                              value={pendingDelete.targetKey}
                              disabled={busy}
                              onChange={(event) =>
                                setPendingDelete({ ...pendingDelete, targetKey: event.target.value })
                              }
                              aria-label="Danh mục thay thế"
                              className="min-h-9 w-full rounded-lg border border-rose-200 bg-white px-2.5 text-xs font-medium text-slate-900 focus:border-rose-400 focus:outline-none"
                            >
                              {categories
                                .filter((other) => other.id !== cat.id)
                                .map((other) => (
                                  <option key={other.key} value={other.key}>
                                    {other.label}
                                  </option>
                                ))}
                            </select>
                          </>
                        ) : (
                          <p>
                            Xóa danh mục <strong>{cat.label}</strong>?
                          </p>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void confirmDelete()}
                            className="inline-flex min-h-8 items-center rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            {busy
                              ? 'Đang xử lý…'
                              : pendingDelete.usageCount > 0
                              ? 'Chuyển & xóa'
                              : 'Xóa'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setPendingDelete(null)}
                            className="inline-flex min-h-8 items-center rounded-lg bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                          >
                            Hủy
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
          </ul>
        </div>
      </div>
    </div>
  );
}
