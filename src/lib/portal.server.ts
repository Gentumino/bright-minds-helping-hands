import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { PAGE_SIZE, type ProblemDetail, type ProblemPage } from "./portal";

// Public, signed-out reads only: RLS allows anyone to read problems, replies and profiles.
function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export async function fetchProblems(input: {
  subject?: string | undefined;
  q?: string | undefined;
  page: number;
}): Promise<ProblemPage> {
  const from = (input.page - 1) * PAGE_SIZE;
  try {
    let query = publicClient()
      .from("problems")
      .select(
        "id, title, details, subject, level, is_solved, created_at, author:profiles(display_name), replies(count)",
      )
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PAGE_SIZE); // one extra row tells us whether another page exists
    if (input.subject) query = query.eq("subject", input.subject);
    if (input.q) query = query.ilike("title", `%${input.q.replace(/[\\%_]/g, "\\$&")}%`);
    const { data, error } = await query;
    if (error) {
      console.error("fetchProblems failed", error);
      return { hasMore: false, problems: [] };
    }
    return {
      hasMore: data.length > PAGE_SIZE,
      problems: data.slice(0, PAGE_SIZE).map((p) => ({
        id: p.id,
        title: p.title,
        preview: p.details.length > 220 ? `${p.details.slice(0, 220)}…` : p.details,
        subject: p.subject,
        level: p.level,
        isSolved: p.is_solved,
        createdAt: p.created_at,
        authorName: p.author?.display_name ?? "A student",
        replyCount: p.replies[0]?.count ?? 0,
      })),
    };
  } catch (cause) {
    console.error("fetchProblems failed", cause);
    return { hasMore: false, problems: [] };
  }
}

export async function fetchProblem(id: string): Promise<ProblemDetail | null> {
  const { data, error } = await publicClient()
    .from("problems")
    .select(
      "id, title, details, subject, level, is_solved, created_at, author_id, author:profiles(display_name), replies(id, body, created_at, author_id, author:profiles(display_name, subjects))",
    )
    .eq("id", id)
    .order("created_at", { referencedTable: "replies", ascending: true })
    .maybeSingle();
  if (error) {
    console.error("fetchProblem failed", error);
    throw new Error("Could not load this problem");
  }
  if (!data) return null;
  return {
    id: data.id,
    title: data.title,
    details: data.details,
    subject: data.subject,
    level: data.level,
    isSolved: data.is_solved,
    createdAt: data.created_at,
    authorId: data.author_id,
    authorName: data.author?.display_name ?? "A student",
    replies: data.replies.map((r) => ({
      id: r.id,
      body: r.body,
      createdAt: r.created_at,
      authorId: r.author_id,
      authorName: r.author?.display_name ?? "A helper",
      authorSubjects: r.author?.subjects ?? [],
    })),
  };
}
