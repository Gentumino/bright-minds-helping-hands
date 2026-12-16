import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { SUBJECTS, profileInputSchema } from "@/lib/portal";
import { myProfileQuery } from "@/lib/portal.queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/profile")({
  loader: ({ context }) => context.queryClient.ensureQueryData(myProfileQuery(context.user.id)),
  head: () => ({
    meta: [
      { title: "My profile — StudyBridge" },
      { name: "description", content: "Your name and the subjects you can help with." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Profile,
  errorComponent: () => <p className="py-24 text-center">We couldn't load your profile. Please refresh.</p>,
  notFoundComponent: () => <p className="py-24 text-center">Profile not found.</p>,
});

function Profile() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(myProfileQuery(user.id));
  const [form, setForm] = useState({
    display_name: data.display_name,
    bio: data.bio,
    subjects: data.subjects,
  });
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async (input: { display_name: string; bio: string; subjects: string[] }) => {
      const { error } = await supabase.from("profiles").upsert({ id: user.id, ...input });
      if (error) throw new Error("We couldn't save your profile. Please try again.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      toast.success("Profile saved");
    },
    onError: (e) => setError(e.message),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = profileInputSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check the form");
      return;
    }
    setError(null);
    save.mutate(parsed.data);
  }

  function toggle(subject: string) {
    setForm((f) => ({
      ...f,
      subjects: f.subjects.includes(subject)
        ? f.subjects.filter((s) => s !== subject)
        : [...f.subjects, subject],
    }));
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">My profile</h1>
      <p className="mt-2 text-muted-foreground">This is shown next to your problems, replies and offers.</p>
      <form onSubmit={onSubmit} className="mt-6 grid gap-5 rounded-xl border border-border bg-card p-6">
        <div className="grid gap-2">
          <Label htmlFor="display_name">Display name</Label>
          <Input
            id="display_name"
            value={form.display_name}
            onChange={(e) => setForm({ ...form, display_name: e.target.value })}
            maxLength={60}
          />
        </div>
        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium">Subjects I can help with</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {SUBJECTS.filter((s) => s !== "Other").map((s) => {
              const on = form.subjects.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(s)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-sm font-medium transition-colors",
                    on
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background hover:bg-accent",
                  )}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="grid gap-2">
          <Label htmlFor="bio">About me</Label>
          <Textarea
            id="bio"
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            rows={4}
            maxLength={500}
            placeholder="e.g. Second-year engineering student, happy to help with calculus."
          />
        </div>
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save profile"}
        </Button>
      </form>
    </div>
  );
}
