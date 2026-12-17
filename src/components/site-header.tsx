import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Lock, LogOut, Palette, PenLine, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";

export function BrandMark({ className }: { className?: string }) {
  return <img src="/favicon.svg" alt="" width={32} height={32} className={className} />;
}

export function SiteHeader() {
  const { session, ready } = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [theme, setTheme] = useState("classic");

  useEffect(() => {
    const saved = localStorage.getItem("studybridge-theme");
    const initial = saved === "ocean" || saved === "forest" || saved === "sunset" || saved === "midnight" ? saved : "classic";
    setTheme(initial);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "midnight");
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("studybridge-theme", theme);
  }, [theme]);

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
        <nav className="flex shrink-0 items-center gap-1 sm:gap-2" aria-label="Main navigation">
          <Link to="/" className="hidden rounded-md px-2 py-2 text-sm font-medium hover:bg-accent md:inline">
            Home
          </Link>
          <a href="/#subjects" className="hidden rounded-md px-2 py-2 text-sm font-medium hover:bg-accent md:inline">
            Subjects
          </a>
          <a href="/#problems" className="hidden rounded-md px-2 py-2 text-sm font-medium hover:bg-accent lg:inline">
            Problems
          </a>
          <label className="relative inline-flex items-center" title="Choose a color theme">
            <Palette className="pointer-events-none absolute left-2 size-4 text-muted-foreground" aria-hidden="true" />
            <select
              value={theme}
              onChange={(event) => setTheme(event.target.value)}
              aria-label="Color theme"
              className="h-9 w-9 cursor-pointer appearance-none rounded-md border border-border bg-card pl-7 text-transparent outline-none sm:w-28 sm:text-sm sm:text-foreground"
            >
              <option value="classic">Classic</option>
              <option value="ocean">Ocean</option>
              <option value="forest">Forest</option>
              <option value="sunset">Sunset</option>
              <option value="midnight">Midnight</option>
            </select>
          </label>
          <Button asChild size="sm">
            <Link to="/ask">
              <PenLine />
              <span className="hidden sm:inline">Post a problem</span>
              <span className="sm:hidden">Post</span>
            </Link>
          </Button>
          {!ready ? null : session ? (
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
