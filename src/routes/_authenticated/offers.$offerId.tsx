import { queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { OfferStatusBadge } from "@/components/offer-panel";
import { TimeAgo } from "@/components/time-ago";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice, type OfferStatus } from "@/lib/portal";
import { cn } from "@/lib/utils";

const offerQuery = (offerId: string) =>
  queryOptions({
    queryKey: ["offers", "one", offerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("offers")
        .select(
          "id, message, price, currency, status, created_at, helper_id, helper:profiles(display_name), problem:problems(id, title, author_id, author:profiles(display_name))",
        )
        .eq("id", offerId)
        .maybeSingle();
      if (error) throw new Error("Could not load this offer");
      if (!data) throw notFound();
      return data;
    },
  });

const messagesQuery = (offerId: string) =>
  queryOptions({
    queryKey: ["offers", "messages", offerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("offer_messages")
        .select("id, body, created_at, sender_id")
        .eq("offer_id", offerId)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .limit(500);
      if (error) throw new Error("Could not load messages");
      return data;
    },
    refetchInterval: 8000,
  });

export const Route = createFileRoute("/_authenticated/offers/$offerId")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(offerQuery(params.offerId)),
  head: () => ({
    meta: [
      { title: "Private offer — StudyBridge" },
      { name: "description", content: "A private help offer and its chat." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OfferPage,
  errorComponent: () => <p className="py-24 text-center">We couldn't load this offer. Please refresh.</p>,
  notFoundComponent: () => (
    <div className="py-24 text-center">
      <h1 className="text-2xl font-bold">This offer isn't here</h1>
      <p className="mt-2 text-muted-foreground">It may have been withdrawn, or it isn't yours to see.</p>
    </div>
  ),
});

function OfferPage() {
  const { offerId } = Route.useParams();
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: offer } = useSuspenseQuery(offerQuery(offerId));
  const accepted = offer.status === "accepted";
  const messages = useQuery({ ...messagesQuery(offerId), enabled: accepted });
  const [body, setBody] = useState("");

  const iAmHelper = offer.helper_id === user.id;
  const helperName = offer.helper?.display_name ?? "The helper";
  const studentName = offer.problem?.author?.display_name ?? "The student";
  const otherName = iAmHelper ? studentName : helperName;

  const answer = useMutation({
    mutationFn: async (status: OfferStatus) => {
      const { error } = await supabase.from("offers").update({ status }).eq("id", offerId);
      if (error) throw new Error("We couldn't save your answer. Please try again.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["offers"] }),
    onError: (e) => toast.error(e.message),
  });

  const send = useMutation({
    mutationFn: async (text: string) => {
      const { error } = await supabase
        .from("offer_messages")
        .insert({ offer_id: offerId, sender_id: user.id, body: text });
      if (error) throw new Error("We couldn't send your message. Please try again.");
    },
    onSuccess: async () => {
      setBody("");
      await queryClient.invalidateQueries({ queryKey: ["offers", "messages", offerId] });
    },
    onError: (e) => toast.error(e.message),
  });

  function onSend(e: FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (text) send.mutate(text.slice(0, 3000));
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-6 px-4 py-8">
      <Link to="/offers" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" />
        All private offers
      </Link>

      <section className="rounded-xl border border-border bg-card p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{formatPrice(offer.price, offer.currency)}</Badge>
          <OfferStatusBadge status={offer.status} />
        </div>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight">
          {iAmHelper ? `Your offer to ${studentName}` : `${helperName}'s offer`}
        </h1>
        {offer.problem && (
          <p className="mt-1 text-sm text-muted-foreground">
            For{" "}
            <Link
              to="/problems/$problemId"
              params={{ problemId: offer.problem.id }}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              {offer.problem.title}
            </Link>
          </p>
        )}
        <p className="mt-4 whitespace-pre-wrap break-words">{offer.message}</p>
        {offer.status === "pending" && !iAmHelper && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button disabled={answer.isPending} onClick={() => answer.mutate("accepted")}>
              Accept
            </Button>
            <Button variant="outline" disabled={answer.isPending} onClick={() => answer.mutate("declined")}>
              Decline
            </Button>
          </div>
        )}
        {accepted && offer.price !== null && (
          <p className="mt-4 rounded-lg bg-secondary p-3 text-sm">
            Agreed price: <strong>{formatPrice(offer.price, offer.currency)}</strong>. Agree in the chat how
            and when it is paid.
          </p>
        )}
      </section>

      <section aria-labelledby="chat-heading" className="rounded-xl border border-border bg-card p-6">
        <h2 id="chat-heading" className="text-lg font-bold">
          Private chat with {otherName}
        </h2>
        {!accepted ? (
          <p className="mt-2 text-muted-foreground">
            {offer.status === "declined"
              ? "This offer was declined, so there is no chat."
              : "The chat opens once the student accepts the offer."}
          </p>
        ) : (
          <>
            <ul className="mt-4 grid gap-2" aria-live="polite">
              {(messages.data ?? []).length === 0 && (
                <li className="text-sm text-muted-foreground">No messages yet. Say hello.</li>
              )}
              {(messages.data ?? []).map((m) => {
                const mine = m.sender_id === user.id;
                return (
                  <li key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                    <div
                      className={cn(
                        "max-w-[85%] rounded-2xl px-4 py-2",
                        mine ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
                      )}
                    >
                      <p className="whitespace-pre-wrap break-words">{m.body}</p>
                      <p className="mt-1 text-xs opacity-75">
                        {mine ? "You" : otherName} · <TimeAgo iso={m.created_at} />
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
            <form onSubmit={onSend} className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
              <Textarea
                aria-label="Message"
                rows={2}
                maxLength={3000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write a message"
              />
              <Button type="submit" disabled={send.isPending || body.trim() === ""}>
                <Send />
                Send
              </Button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
