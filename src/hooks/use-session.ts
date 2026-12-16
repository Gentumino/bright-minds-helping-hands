import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { sessionQuery } from "@/lib/portal.queries";

// The signed-in user for UI. Stays "not ready" until after the first browser render so the
// server-rendered page and the first browser render always match.
export function useSession() {
  const { data, isPending } = useQuery(sessionQuery);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const ready = mounted && !isPending;
  return { session: ready ? (data ?? null) : null, ready };
}
