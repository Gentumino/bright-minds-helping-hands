import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { getProblem, listProblems } from "./portal.functions";

export const problemsQuery = (filters: { subject?: string; q?: string; page: number }) =>
  queryOptions({
    queryKey: ["problems", filters],
    queryFn: () => listProblems({ data: filters }),
  });

export const problemQuery = (id: string) =>
  queryOptions({
    queryKey: ["problem", id],
    queryFn: async () => {
      const problem = await getProblem({ data: { id } });
      if (!problem) throw notFound();
      return problem;
    },
  });

// Browser-only: the session lives in the browser, so this never runs during server rendering.
export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    return user ? { id: user.id, email: user.email ?? "" } : null;
  },
  staleTime: Infinity,
});

export const myProfileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("display_name, bio, subjects")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw new Error("Could not load your profile");
      return data ?? { display_name: "", bio: "", subjects: [] };
    },
  });
