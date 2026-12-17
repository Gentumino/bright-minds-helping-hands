import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { CheckCircle2, Coins, Lock, MessageCircle, MessagesSquare, PenLine, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { TimeAgo } from "@/components/time-ago";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SUBJECTS, SUBJECT_INFO } from "@/lib/portal";
import { problemsQuery } from "@/lib/portal.queries";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  subject: z.string().optional(),
  q: z.string().optional(),
  page: z.number().default(1).catch(1),
});

function toFilters(s: { subject?: string | undefined; q?: string | undefined; page: number }) {
  const q = s.q?.trim().slice(0, 100);
  return {
    page: Math.min(Math.max(Math.trunc(s.page) || 1, 1), 10000),
    ...(s.subject ? { subject: s.subject.slice(0, 40) } : {}),
    ...(q ? { q } : {}),
  };
}

const description =
  "Post the problems you are stuck on in any subject. People who know the topic reply in public, or offer private and paid help.";

export const Route = createFileRoute("/")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ subject: search.subject, q: search.q, page: search.page }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(problemsQuery(toFilters(deps))),
  head: () => ({
    meta: [
      { title: "StudyBridge — get help with any subject" },
      { name: "description", content: description },
      { property: "og:title", content: "StudyBridge — get help with any subject" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: ({ reset }: ErrorComponentProps) => (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">We couldn't load the problems</h1>
      <p className="mt-2 text-muted-foreground">Please try again in a moment.</p>
      <Button className="mt-6" onClick={reset}>
        Try again
      </Button>
    </div>
  ),
  notFoundComponent: () => <p className="py-24 text-center">Page not found.</p>,
});

const WAYS = [
  { icon: MessagesSquare, title: "Public replies", text: "Anyone can answer under a problem, so everyone learns." },
  { icon: Lock, title: "Private offers", text: "A helper offers to work with you one to one in a private chat." },
  { icon: Coins, title: "Paid tutoring", text: "Helpers can name a price. You decide whether to accept." },
];

function Index() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const filters = toFilters(search);
  const { data } = useSuspenseQuery(problemsQuery(filters));
  const [text, setText] = useState(search.q ?? "");

  function onSearch(e: FormEvent) {
    e.preventDefault();
    void navigate({ to: ".", search: (prev) => ({ ...prev, q: text.trim() || undefined, page: 1 }) });
  }

  const chip = (active: boolean) =>
    cn(
      "rounded-full border px-3 py-1 text-sm font-medium transition-colors",
      active
        ? "border-primary bg-primary text-primary-foreground"
        : "border-border bg-card text-foreground hover:bg-accent",
    );

  return (
    <div>
      <section className="border-b border-border bg-secondary">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
          <p className="inline-block rounded-full bg-highlight px-3 py-1 text-sm font-semibold text-highlight-foreground">
            Any subject · Any level
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-extrabold tracking-tight text-balance sm:text-6xl">
            Stuck on a problem? Someone here can help.
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
            Post what you are stuck on. People who know the subject reply in public, or offer to help you
            privately.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/ask">
                <PenLine />
                Post a problem
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#problems">Help someone</a>
            </Button>
          </div>
          <ul className="mt-10 grid gap-4 sm:grid-cols-3">
            {WAYS.map((w) => (
              <li key={w.title} className="rounded-xl border border-border bg-card p-4">
                <w.icon className="size-5 text-primary" aria-hidden="true" />
                <h2 className="mt-2 text-base font-bold">{w.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{w.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="subjects" className="border-b border-border bg-card/70">
        <div className="mx-auto max-w-5xl px-4 py-10">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">Subject guide</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Find help in every subject</h2>
            <p className="mt-2 text-muted-foreground">
              Browse a subject to see the latest student questions and find someone who can help.
            </p>
          </div>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SUBJECTS.map((subject) => (
              <li key={subject}>
                <Link
                  to="/"
                  search={(prev) => ({ ...prev, subject, page: 1 })}
                  className="group block h-full rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/50 hover:shadow-sm"
                >
                  <h3 className="font-bold group-hover:text-primary">{subject}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{SUBJECT_INFO[subject].description}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="problems" className="mx-auto max-w-5xl scroll-mt-20 px-4 py-10">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <h2 className="text-2xl font-bold tracking-tight">Latest problems</h2>
          <form onSubmit={onSearch} className="flex gap-2" role="search">
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Search problems"
              aria-label="Search problems"
              className="min-w-0 bg-card sm:w-64"
              maxLength={100}
            />
            <Button type="submit" variant="secondary" aria-label="Search">
              <Search />
            </Button>
          </form>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/" search={(prev) => ({ ...prev, subject: undefined, page: 1 })} className={chip(!filters.subject)}>
            All subjects
          </Link>
          {SUBJECTS.map((s) => (
            <Link
              key={s}
              to="/"
              search={(prev) => ({ ...prev, subject: s, page: 1 })}
              className={chip(filters.subject === s)}
            >
              {s}
            </Link>
          ))}
        </div>

        {data.problems.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-border bg-card p-10 text-center">
            <h3 className="text-lg font-bold">
              {filters.subject || filters.q ? "No problems match yet" : "No problems posted yet"}
            </h3>
            <p className="mt-1 text-muted-foreground">Be the first to ask for help.</p>
            <Button asChild className="mt-4">
              <Link to="/ask">Post a problem</Link>
            </Button>
          </div>
        ) : (
          <ul className="mt-6 grid gap-3">
            {data.problems.map((p) => (
              <li key={p.id}>
                <Link
                  to="/problems/$problemId"
                  params={{ problemId: p.id }}
                  className="block rounded-xl border border-border bg-card p-5 transition-shadow hover:shadow-md"
                >
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Badge>{p.subject}</Badge>
                    <Badge variant="secondary">{p.level}</Badge>
                    {p.isSolved && (
                      <span className="inline-flex items-center gap-1 font-semibold text-success">
                        <CheckCircle2 className="size-4" aria-hidden="true" />
                        Solved
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 text-lg font-bold leading-snug">{p.title}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{p.preview}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span>{p.authorName}</span>
                    <TimeAgo iso={p.createdAt} />
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="size-4" aria-hidden="true" />
                      {p.replyCount} {p.replyCount === 1 ? "reply" : "replies"}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {(filters.page > 1 || data.hasMore) && (
          <div className="mt-6 flex items-center justify-between">
            {filters.page > 1 ? (
              <Button asChild variant="outline">
                <Link to="/" search={(prev) => ({ ...prev, page: filters.page - 1 })}>
                  Newer
                </Link>
              </Button>
            ) : (
              <span />
            )}
            {data.hasMore && (
              <Button asChild variant="outline">
                <Link to="/" search={(prev) => ({ ...prev, page: filters.page + 1 })}>
                  Older
                </Link>
              </Button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
