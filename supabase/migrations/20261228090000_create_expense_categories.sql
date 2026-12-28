CREATE TABLE public.expense_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  key text NOT NULL CHECK (char_length(btrim(key)) BETWEEN 1 AND 40),
  label text NOT NULL CHECK (char_length(btrim(label)) BETWEEN 1 AND 40),
  color text NOT NULL DEFAULT 'slate' CHECK (
    color IN ('orange', 'sky', 'pink', 'indigo', 'emerald', 'amber', 'violet', 'rose', 'teal', 'slate')
  ),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, key)
);

CREATE UNIQUE INDEX expense_categories_user_label_idx
  ON public.expense_categories (user_id, lower(btrim(label)));

ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.expense_categories FROM anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.expense_categories TO authenticated;
GRANT INSERT (user_id, key, label, color, sort_order),
      UPDATE (label, color, sort_order) ON TABLE public.expense_categories TO authenticated;

CREATE POLICY select_own_expense_categories ON public.expense_categories FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY insert_own_expense_categories ON public.expense_categories FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY update_own_expense_categories ON public.expense_categories FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY delete_own_expense_categories ON public.expense_categories FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

ALTER TABLE public.expenses DROP CONSTRAINT IF EXISTS expenses_category_check;
ALTER TABLE public.expenses
  ADD CONSTRAINT expenses_category_check CHECK (char_length(btrim(category)) BETWEEN 1 AND 40);

INSERT INTO public.expense_categories (user_id, key, label, color, sort_order)
SELECT u.id, d.key, d.label, d.color, d.sort_order
FROM auth.users AS u
CROSS JOIN (
  VALUES
    ('food', 'Ăn uống', 'orange', 0),
    ('transport', 'Đi lại', 'sky', 1),
    ('shopping', 'Mua sắm', 'pink', 2),
    ('bills', 'Hóa đơn', 'indigo', 3),
    ('other', 'Khác', 'slate', 4)
) AS d(key, label, color, sort_order)
ON CONFLICT (user_id, key) DO NOTHING;
