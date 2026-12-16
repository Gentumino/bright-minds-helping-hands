import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { OfferStatusBadge } from "@/components/offer-panel";
import { TimeAgo } from "@/components/time-ago";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/portal";

const myOffersQuery = (userId: string) =>
  queryOptions({
    queryKey: ["offers", "mine", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("offers")
        .select(
          "id, message, price, currency, status, created_at, helper_id, helper:profiles(display_name), problem:problems(id, title)",
        )
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(100);
      if (error) throw new Error("Could not load offers");
      return data;
    },
  });

export const Route = createFileRoute("/_authenticated/offers/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(myOffersQuery(context.user.id)),
  head: () => ({
    meta: [
      { title: "Private offers — StudyBridge" },
      { name: "description", content: "Private and paid help offers you sent or received." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Offers,
  errorComponent: () => <p className="py-24 text-center">We couldn't load your offers. Please refresh.</p>,
  notFoundComponent: () => <p className="py-24 text-center">Page not found.</p>,
});

function Offers() {
  const { user } = Route.useRouteContext();
  const { data } = useSuspenseQuery(myOffersQuery(user.id));
  const received = data.filter((o) => o.helper_id !== user.id);
  const sent = data.filter((o) => o.helper_id === user.id);

  const group = (title: string, empty: string, items: typeof data, mine: boolean) => (
    <section className="mt-8">
      <h2 className="text-xl font-bold">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-2 text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-3 grid gap-3">
          {items.map((o) => (
            <li key={o.id}>
              <Link
                to="/offers/$offerId"
                params={{ offerId: o.id }}
                className="block rounded-xl border border-border bg-card p-5 transition-shadow hover:shadow-md"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{formatPrice(o.price, o.currency)}</Badge>
                  <OfferStatusBadge status={o.status} />
                </div>
                <h3 className="mt-2 font-bold">{o.problem?.title ?? "Problem"}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {mine ? "You offered" : `${o.helper?.display_name ?? "A helper"} offered`} ·{" "}
                  <TimeAgo iso={o.created_at} />
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">Private offers</h1>
      <p className="mt-2 text-muted-foreground">Only you and the other person can see these.</p>
      {group("Offers on your problems", "No one has sent you a private offer yet.", received, false)}
      {group("Offers you sent", "You haven't offered private help yet.", sent, true)}
    </div>
  );
}
