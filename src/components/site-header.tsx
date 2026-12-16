import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Lock, LogOut, PenLine, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { sessionQuery } from "@/lib/portal.queries";

export function BrandMark({ className }: { className?: string }) {
  return <img src="/favicon.svg" alt="" width={32} height={32} className={className} />;
}

export function SiteHeader() {
  const { data: session, isPending } = useQuery(sessionQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/", replace: true });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-sm">
      <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
        <Link to="/" className="flex min-w-0 items-center gap-2">
          <BrandMark className="size-8 shrink-0" />
          <span className="truncate font-display text-xl font-bold tracking-tight">StudyBridge</span>
        </Link>
        <nav className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Button asChild size="sm">
            <Link to="/ask">
              <PenLine />
              <span className="hidden sm:inline">Post a problem</span>
              <span className="sm:hidden">Post</span>
            </Link>
          </Button>
          {isPending ? null : session ? (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link to="/offers" aria-label="Private offers">
                  <Lock />
                  <span className="hidden sm:inline">Offers</span>
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link to="/profile" aria-label="My profile">
                  <UserRound />
                  <span className="hidden sm:inline">My profile</span>
                </Link>
              </Button>
              <Button variant="ghost" size="sm" onClick={handleSignOut} aria-label="Sign out">
                <LogOut />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </>
          ) : (
            <Button asChild variant="outline" size="sm">
              <Link to="/auth">Sign in</Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
