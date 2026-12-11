ALTER TABLE public.room_data ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.room_data FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.room_data TO authenticated;

DO $$
DECLARE
  existing_policy record;
BEGIN
  FOR existing_policy IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'room_data'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.room_data', existing_policy.policyname);
  END LOOP;
END
$$;

CREATE POLICY "Authenticated users can manage cleaning data"
  ON public.room_data
  FOR ALL
  TO authenticated
  USING ((auth.jwt() ->> 'email') IN ('pjppsdm@example.com', 'obppsdm@example.com'))
  WITH CHECK ((auth.jwt() ->> 'email') IN ('pjppsdm@example.com', 'obppsdm@example.com'));
