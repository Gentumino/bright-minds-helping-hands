import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate, type ErrorComponentProps } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { OfferPanel } from "@/components/offer-panel";
import { TimeAgo } from "@/components/time-ago";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { replyInputSchema } from "@/lib/portal";
import { useSession } from "@/hooks/use-session";
import { problemQuery } from "@/lib/portal.queries";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Missing() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">This problem isn't here</h1>
      <p className="mt-2 text-muted-foreground">It may have been removed by the student who posted it.</p>
      <Button asChild className="mt-6">
        <Link to="/">Browse problems</Link>
      </Button>
    </div>
  );
}

export const Route = createFileRoute("/problems/$problemId")({
  loader: ({ context, params }) => {
    if (!UUID.test(params.problemId)) throw notFound();
    return context.queryClient.ensureQueryData(problemQuery(params.problemId));
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: "Problem — StudyBridge" }, { name: "robots", content: "noindex" }] };
    }
    const title = `${loaderData.title} — StudyBridge`;
    const description = loaderData.details.slice(0, 155);
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: ProblemPage,
  notFoundComponent: Missing,
  errorComponent: ({ reset }: ErrorComponentProps) => (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">We couldn't load this problem</h1>
      <Button className="mt-6" onClick={reset}>
        Try again
      </Button>
    </div>
  ),
});

function ProblemPage() {
  const { problemId } = Route.useParams();
  const { data: problem } = useSuspenseQuery(problemQuery(problemId));
  const { session } = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const userId = session?.id ?? null;
  const isAuthor = userId === problem.authorId;
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["problem", problemId] });
    await queryClient.invalidateQueries({ queryKey: ["problems"] });
  };

  const reply = useMutation({
    mutationFn: async (text: string) => {
      const { error } = await supabase
        .from("replies")
        .insert({ problem_id: problemId, author_id: userId ?? "", body: text });
      if (error) throw new Error("We couldn't post your reply. Please try again.");
    },
    onSuccess: async () => {
      setBody("");
      await refresh();
      toast.success("Reply posted");
    },
    onError: (e) => setError(e.message),
  });

  const deleteReply = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("replies").delete().eq("id", id);
      if (error) throw new Error("We couldn't delete the reply. Please try again.");
    },
    onSuccess: refresh,
    onError: (e) => toast.error(e.message),
  });

  const setSolved = useMutation({
    mutationFn: async (solved: boolean) => {
      const { error } = await supabase.from("problems").update({ is_solved: solved }).eq("id", problemId);
      if (error) throw new Error("We couldn't update the problem. Please try again.");
    },
    onSuccess: refresh,
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("problems").delete().eq("id", problemId);
      if (error) throw new Error("We couldn't delete the problem. Please try again.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["problems"] });
      toast.success("Problem deleted");
      void navigate({ to: "/" });
    },
    onError: (e) => toast.error(e.message),
  });

  function onReply(e: FormEvent) {
    e.preventDefault();
    const parsed = replyInputSchema.safeParse({ body });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please write a reply");
      return;
    }
    setError(null);
    reply.mutate(parsed.data.body);
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-8 px-4 py-8">
      <Link to="/" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" />
        All problems
      </Link>

      <article className="rounded-xl border border-border bg-card p-6">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge>{problem.subject}</Badge>
          <Badge variant="secondary">{problem.level}</Badge>
          {problem.isSolved && (
            <span className="inline-flex items-center gap-1 font-semibold text-success">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              Solved
            </span>
          )}
        </div>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{problem.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Asked by {problem.authorName} · <TimeAgo iso={problem.createdAt} />
        </p>
        <p className="mt-4 whitespace-pre-wrap break-words leading-relaxed">{problem.details}</p>

        {isAuthor && (
          <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
            <Button
              size="sm"
              variant={problem.isSolved ? "outline" : "default"}
              disabled={setSolved.isPending}
              onClick={() => setSolved.mutate(!problem.isSolved)}
            >
              <CheckCircle2 />
              {problem.isSolved ? "Mark as not solved" : "Mark as solved"}
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="ghost">
                  <Trash2 />
                  Delete
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this problem?</AlertDialogTitle>
                  <AlertDialogDescription>
                    The problem, its replies and its private offers will be removed for good.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep it</AlertDialogCancel>
                  <AlertDialogAction onClick={() => remove.mutate()}>Delete problem</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </article>

      <section aria-labelledby="replies-heading">
        <h2 id="replies-heading" className="text-xl font-bold">
          {problem.replies.length} {problem.replies.length === 1 ? "reply" : "replies"}
        </h2>
        {problem.replies.length === 0 && (
          <p className="mt-2 text-muted-foreground">No one has replied yet. Be the first to help.</p>
        )}
        <ul className="mt-4 grid gap-3">
          {problem.replies.map((r) => (
            <li key={r.id} className="rounded-xl border border-border bg-card p-5">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {r.authorName}
                    {r.authorId === problem.authorId && (
                      <span className="ml-2 text-xs font-medium text-muted-foreground">asked this</span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {r.authorSubjects.length > 0 && <>Helps with {r.authorSubjects.join(", ")} · </>}
                    <TimeAgo iso={r.createdAt} />
                  </p>
                </div>
                {r.authorId === userId && (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Delete my reply"
                    disabled={deleteReply.isPending}
                    onClick={() => deleteReply.mutate(r.id)}
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>
              <p className="mt-3 whitespace-pre-wrap break-words leading-relaxed">{r.body}</p>
            </li>
          ))}
        </ul>

        {userId ? (
          <form onSubmit={onReply} className="mt-5 grid gap-3 rounded-xl border border-border bg-card p-5">
            <Label htmlFor="reply">{isAuthor ? "Add a reply" : "Reply in public"}</Label>
            <Textarea
              id="reply"
              rows={4}
              maxLength={5000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Explain the steps, not just the answer."
            />
            {error && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={reply.isPending} className="justify-self-start">
              {reply.isPending ? "Posting…" : "Post reply"}
            </Button>
          </form>
        ) : (
          <div className="mt-5 rounded-xl border border-dashed border-border bg-card p-5">
            <p className="font-medium">Know how to solve this?</p>
            <Button asChild className="mt-3">
              <Link to="/auth">Sign in to reply</Link>
            </Button>
          </div>
        )}
      </section>

      <OfferPanel problemId={problemId} authorId={problem.authorId} userId={userId} />
    </div>
  );
}
