<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Public reads (problem list, problem page) go through server functions in `src/lib/portal.functions.ts` using the publishable-key client in `portal.server.ts`, so pages render on the server for sharing and search.
- Writes and signed-in-only reads (offers, chat, own profile) use the browser Supabase client and rely on RLS; no server function duplicates those rules.
- Subjects, levels and input schemas live in `src/lib/portal.ts`; query options in `src/lib/portal.queries.ts`. Routes import from there, not inline.
- Signed-in state for UI comes from the `useSession` hook (query key `["session"]`), which waits for the first browser render to avoid hydration mismatches; the only `onAuthStateChange` listener is in `src/routes/__root.tsx`.
- Each offer stores its own currency; the allowed list is `CURRENCIES` in `src/lib/portal.ts` and prices are shown only through `formatPrice`.
