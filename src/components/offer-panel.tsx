import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { CURRENCIES, formatPrice, offerInputSchema, type OfferStatus } from "@/lib/portal";

const STATUS_LABEL: Record<string, string> = {
  pending: "Waiting for an answer",
  accepted: "Accepted",
  declined: "Declined",
};

export function OfferStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={status === "accepted" ? "default" : "secondary"}>{STATUS_LABEL[status] ?? status}</Badge>
  );
}

// Private and paid offers on one problem. The database only returns the offers the viewer may see:
// the student sees every offer on their problem, a helper sees only their own.
export function OfferPanel({
  problemId,
  authorId,
  userId,
}: {
  problemId: string;
  authorId: string;
  userId: string | null;
}) {
  const queryClient = useQueryClient();
  const isAuthor = userId === authorId;
  const key = ["offers", "problem", problemId, userId];

  const offers = useQuery({
    queryKey: key,
    enabled: userId !== null,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("offers")
        .select("id, message, price, currency, status, created_at, helper_id, helper:profiles(display_name, subjects)")
        .eq("problem_id", problemId)
        .order("created_at", { ascending: true });
      if (error) throw new Error("Could not load offers");
      return data;
    },
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["offers"] });

  const answer = useMutation({
    mutationFn: async (input: { id: string; status: OfferStatus }) => {
      const { error } = await supabase.from("offers").update({ status: input.status }).eq("id", input.id);
      if (error) throw new Error("We couldn't save your answer. Please try again.");
    },
    onSuccess: refresh,
    onError: (e) => toast.error(e.message),
  });

  const withdraw = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("offers").delete().eq("id", id);
      if (error) throw new Error("We couldn't withdraw your offer. Please try again.");
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Offer withdrawn");
    },
    onError: (e) => toast.error(e.message),
  });

  const [form, setForm] = useState<{ message: string; price: string; currency: string }>({
    message: "",
    price: "",
    currency: CURRENCIES[0],
  });
  const [error, setError] = useState<string | null>(null);

  const send = useMutation({
    mutationFn: async (input: { message: string; price: number | null; currency: string }) => {
      const { error } = await supabase
        .from("offers")
        .insert({ ...input, problem_id: problemId, helper_id: userId ?? "" });
      if (error) throw new Error("We couldn't send your offer. Please try again.");
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Offer sent — only the student can see it");
    },
    onError: (e) => setError(e.message),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = offerInputSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check the form");
      return;
    }
    setError(null);
    send.mutate(parsed.data);
  }

  const list = offers.data ?? [];

  return (
    <section className="rounded-xl border border-border bg-secondary p-5" aria-labelledby="offers-heading">
      <h2 id="offers-heading" className="flex items-center gap-2 text-lg font-bold">
        <Lock className="size-4 text-primary" aria-hidden="true" />
        {isAuthor ? "Private offers for you" : "Offer private help"}
      </h2>

      {userId === null ? (
        <div className="mt-2">
          <p className="text-sm text-muted-foreground">
            Offer to help one to one, for free or for a price. Only the student sees your offer.
          </p>
          <Button asChild variant="outline" className="mt-3">
            <Link to="/auth">Sign in to offer private help</Link>
          </Button>
        </div>
      ) : offers.isPending ? (
        <p className="mt-2 text-sm text-muted-foreground">Loading…</p>
      ) : offers.isError ? (
        <p className="mt-2 text-sm text-destructive">We couldn't load the offers. Please refresh.</p>
      ) : isAuthor ? (
        list.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            No private offers yet. When a helper sends one, it shows up here — only you can see it.
          </p>
        ) : (
          <ul className="mt-3 grid gap-3">
            {list.map((o) => (
              <li key={o.id} className="rounded-lg border border-border bg-card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{o.helper?.display_name ?? "A helper"}</span>
                  <Badge variant="outline">{formatPrice(o.price, o.currency)}</Badge>
                  <OfferStatusBadge status={o.status} />
                </div>
                {o.helper && o.helper.subjects.length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">Helps with {o.helper.subjects.join(", ")}</p>
                )}
                <p className="mt-2 whitespace-pre-wrap text-sm">{o.message}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {o.status === "pending" && (
                    <>
                      <Button
                        size="sm"
                        disabled={answer.isPending}
                        onClick={() => answer.mutate({ id: o.id, status: "accepted" })}
                      >
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={answer.isPending}
                        onClick={() => answer.mutate({ id: o.id, status: "declined" })}
                      >
                        Decline
                      </Button>
                    </>
                  )}
                  {o.status === "accepted" && (
                    <Button asChild size="sm">
                      <Link to="/offers/$offerId" params={{ offerId: o.id }}>
                        Open private chat
                      </Link>
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )
      ) : list[0] ? (
        <div className="mt-3 rounded-lg border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">Your offer</span>
            <Badge variant="outline">{formatPrice(list[0].price, list[0].currency)}</Badge>
            <OfferStatusBadge status={list[0].status} />
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm">{list[0].message}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {list[0].status === "accepted" && (
              <Button asChild size="sm">
                <Link to="/offers/$offerId" params={{ offerId: list[0].id }}>
                  Open private chat
                </Link>
              </Button>
            )}
            {list[0].status === "pending" && (
              <Button
                size="sm"
                variant="outline"
                disabled={withdraw.isPending}
                onClick={() => {
                  const mine = list[0];
                  if (mine) withdraw.mutate(mine.id);
                }}
              >
                Withdraw offer
              </Button>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-3 grid gap-4">
          <p className="text-sm text-muted-foreground">
            Only the student sees this. If they accept, you get a private chat together.
          </p>
          <div className="grid gap-2">
            <Label htmlFor="offer-message">How can you help?</Label>
            <Textarea
              id="offer-message"
              className="bg-card"
              rows={3}
              maxLength={2000}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="e.g. I tutor calculus and can walk you through this step by step."
            />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <div className="grid gap-2">
              <Label htmlFor="offer-price">Price (leave empty for free help)</Label>
              <Input
                id="offer-price"
                className="bg-card"
                inputMode="decimal"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="Free"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="offer-currency">Currency</Label>
              <Select value={form.currency} onValueChange={(currency) => setForm({ ...form, currency })}>
                <SelectTrigger id="offer-currency" className="w-24 bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" disabled={send.isPending} className="justify-self-start">
            {send.isPending ? "Sending…" : "Send private offer"}
          </Button>
        </form>
      )}
    </section>
  );
}
