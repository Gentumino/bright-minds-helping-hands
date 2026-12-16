import { formatDistanceToNow } from "date-fns";

export function TimeAgo({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {formatDistanceToNow(new Date(iso), { addSuffix: true })}
    </time>
  );
}
