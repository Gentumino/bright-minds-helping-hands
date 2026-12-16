CREATE TABLE public.offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  problem_id uuid NOT NULL REFERENCES public.problems(id) ON DELETE CASCADE,
  helper_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message text NOT NULL CHECK (char_length(message) BETWEEN 2 AND 2000),
  price numeric(10,2) CHECK (price IS NULL OR price > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (problem_id, helper_id)
);
CREATE INDEX offers_helper_idx ON public.offers (helper_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.offers TO authenticated;
GRANT UPDATE (status) ON public.offers TO authenticated;
GRANT ALL ON public.offers TO service_role;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Helper and student read offers" ON public.offers FOR SELECT TO authenticated
  USING (helper_id = (select auth.uid()) OR problem_id IN (SELECT id FROM public.problems WHERE author_id = (select auth.uid())));
CREATE POLICY "Helpers send offers on others' problems" ON public.offers FOR INSERT TO authenticated
  WITH CHECK (helper_id = (select auth.uid()) AND status = 'pending'
    AND problem_id NOT IN (SELECT id FROM public.problems WHERE author_id = (select auth.uid())));
CREATE POLICY "Students answer offers" ON public.offers FOR UPDATE TO authenticated
  USING (problem_id IN (SELECT id FROM public.problems WHERE author_id = (select auth.uid())))
  WITH CHECK (problem_id IN (SELECT id FROM public.problems WHERE author_id = (select auth.uid())));
CREATE POLICY "Helpers withdraw offers" ON public.offers FOR DELETE TO authenticated
  USING (helper_id = (select auth.uid()));

CREATE TABLE public.offer_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 3000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX offer_messages_offer_idx ON public.offer_messages (offer_id, created_at);
CREATE INDEX offer_messages_sender_idx ON public.offer_messages (sender_id);
GRANT SELECT, INSERT ON public.offer_messages TO authenticated;
GRANT ALL ON public.offer_messages TO service_role;
ALTER TABLE public.offer_messages ENABLE ROW LEVEL SECURITY;
-- The sub-select on offers is itself limited to the helper and the student by the offers policy.
CREATE POLICY "Participants read messages" ON public.offer_messages FOR SELECT TO authenticated
  USING (offer_id IN (SELECT id FROM public.offers));
CREATE POLICY "Participants write after acceptance" ON public.offer_messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = (select auth.uid()) AND offer_id IN (SELECT id FROM public.offers WHERE status = 'accepted'));