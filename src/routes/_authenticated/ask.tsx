import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { LEVELS, SUBJECTS, problemInputSchema } from "@/lib/portal";

export const Route = createFileRoute("/_authenticated/ask")({
  head: () => ({
    meta: [
      { title: "Post a problem — StudyBridge" },
      { name: "description", content: "Describe the problem you are stuck on and get help." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Ask,
});

function Ask() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ title: "", details: "", subject: "", level: "" });
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: async (input: { title: string; details: string; subject: string; level: string }) => {
      const { data, error } = await supabase
        .from("problems")
        .insert({ ...input, author_id: user.id })
        .select("id")
        .single();
      if (error) throw new Error("We couldn't post your problem. Please try again.");
      return data.id;
    },
    onSuccess: async (id) => {
      await queryClient.invalidateQueries({ queryKey: ["problems"] });
      toast.success("Your problem is posted");
      void navigate({ to: "/problems/$problemId", params: { problemId: id } });
    },
    onError: (e) => setError(e.message),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = problemInputSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check the form");
      return;
    }
    setError(null);
    create.mutate(parsed.data);
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">Post a problem</h1>
      <p className="mt-2 text-muted-foreground">
        The clearer you describe it, the faster someone can help. Say what you tried.
      </p>
      <form onSubmit={onSubmit} className="mt-6 grid gap-5 rounded-xl border border-border bg-card p-6">
        <div className="grid gap-2">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. How do I factorise x² − 5x + 6?"
            maxLength={150}
          />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="subject">Subject</Label>
            <Select value={form.subject} onValueChange={(subject) => setForm({ ...form, subject })}>
              <SelectTrigger id="subject">
                <SelectValue placeholder="Pick a subject" />
              </SelectTrigger>
              <SelectContent>
                {SUBJECTS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="level">Level</Label>
            <Select value={form.level} onValueChange={(level) => setForm({ ...form, level })}>
              <SelectTrigger id="level">
                <SelectValue placeholder="Pick your level" />
              </SelectTrigger>
              <SelectContent>
                {LEVELS.map((l) => (
                  <SelectItem key={l} value={l}>
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="details">Describe the problem</Label>
          <Textarea
            id="details"
            value={form.details}
            onChange={(e) => setForm({ ...form, details: e.target.value })}
            rows={8}
            maxLength={5000}
            placeholder="Write the full question, what you tried, and where you got stuck."
          />
        </div>
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" disabled={create.isPending}>
          {create.isPending ? "Posting…" : "Post problem"}
        </Button>
      </form>
    </div>
  );
}
