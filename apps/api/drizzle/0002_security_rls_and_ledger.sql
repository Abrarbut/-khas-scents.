-- D-005: Enable Row Level Security on every application table with NO
-- policies. Supabase's Data API roles (anon, authenticated) are denied all
-- access; the API connects as the table owner, which bypasses RLS.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
  END LOOP;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.reject_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only; % is not allowed', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'restrict_violation';
END $$;
--> statement-breakpoint
-- The inventory ledger and the admin audit log are immutable.
CREATE TRIGGER inventory_transactions_append_only
  BEFORE UPDATE OR DELETE ON public.inventory_transactions
  FOR EACH ROW EXECUTE FUNCTION public.reject_mutation();
--> statement-breakpoint
CREATE TRIGGER admin_activity_logs_append_only
  BEFORE UPDATE OR DELETE ON public.admin_activity_logs
  FOR EACH ROW EXECUTE FUNCTION public.reject_mutation();
--> statement-breakpoint
-- Order line snapshots are immutable after insert.
CREATE TRIGGER order_items_immutable
  BEFORE UPDATE ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION public.reject_mutation();
