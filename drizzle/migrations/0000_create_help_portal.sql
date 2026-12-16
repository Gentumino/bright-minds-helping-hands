CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 60),
  subjects text[] NOT NULL DEFAULT '{}',
  bio text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read profiles" ON public.profiles FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE TABLE public.problems (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 5 AND 150),
  details text NOT NULL CHECK (char_length(details) BETWEEN 10 AND 5000),
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 40),
  level text NOT NULL CHECK (char_length(level) BETWEEN 1 AND 40),
  is_solved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX problems_created_idx ON public.problems (created_at DESC, id);
CREATE INDEX problems_subject_idx ON public.problems (subject, created_at DESC);
CREATE INDEX problems_author_idx ON public.problems (author_id, created_at DESC);
GRANT SELECT ON public.problems TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.problems TO authenticated;
GRANT ALL ON public.problems TO service_role;
ALTER TABLE public.problems ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read problems" ON public.problems FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users post own problems" ON public.problems FOR INSERT TO authenticated WITH CHECK (author_id = (select auth.uid()));
CREATE POLICY "Authors update own problems" ON public.problems FOR UPDATE TO authenticated USING (author_id = (select auth.uid())) WITH CHECK (author_id = (select auth.uid()));
CREATE POLICY "Authors delete own problems" ON public.problems FOR DELETE TO authenticated USING (author_id = (select auth.uid()));

CREATE TABLE public.replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  problem_id uuid NOT NULL REFERENCES public.problems(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 2 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX replies_problem_idx ON public.replies (problem_id, created_at);
CREATE INDEX replies_author_idx ON public.replies (author_id);
GRANT SELECT ON public.replies TO anon;
GRANT SELECT, INSERT, DELETE ON public.replies TO authenticated;
GRANT ALL ON public.replies TO service_role;
ALTER TABLE public.replies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read replies" ON public.replies FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users post own replies" ON public.replies FOR INSERT TO authenticated WITH CHECK (author_id = (select auth.uid()));
CREATE POLICY "Authors delete own replies" ON public.replies FOR DELETE TO authenticated USING (author_id = (select auth.uid()));

CREATE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (
    NEW.id,
    left(COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data->>'display_name'), ''),
      NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
      NULLIF(trim(NEW.raw_user_meta_data->>'name'), ''),
      NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
      'Student'
    ), 60)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();