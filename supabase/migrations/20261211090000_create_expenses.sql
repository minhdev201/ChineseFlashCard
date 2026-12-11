CREATE TABLE public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  amount integer NOT NULL CHECK (amount > 0),
  spent_on date NOT NULL CHECK (spent_on BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'),
  category text NOT NULL CHECK (category IN ('food', 'transport', 'shopping', 'bills', 'other')),
  note text CHECK (char_length(note) <= 200),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX expenses_user_date_idx
  ON public.expenses (user_id, spent_on DESC, created_at DESC, id DESC);

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.expenses FROM anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.expenses TO authenticated;
GRANT INSERT (user_id, amount, spent_on, category, note),
      UPDATE (amount, spent_on, category, note) ON TABLE public.expenses TO authenticated;

CREATE POLICY select_own_expenses ON public.expenses FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY insert_own_expenses ON public.expenses FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY update_own_expenses ON public.expenses FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY delete_own_expenses ON public.expenses FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));
