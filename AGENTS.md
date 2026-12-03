<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture
- All family data access goes through `FamilyProvider` in `src/lib/store.tsx` and syncs with Lovable Cloud (activities table, jsonb per activity, realtime). Access is limited to emails in family_allowed_emails via RLS is_family() and a signup trigger.
- Recurrence and reminder timing rules live as pure functions in `src/lib/family.ts`, covered by `family.test.ts`.
- Calendar recipient photos use the shared ParticipantAvatars renderer and ActivityCard's participantsOnly mode, keeping recipients distinct from the responsible person without changing other screens.
- Push registration is authenticated and owner-scoped; Firebase gateway calls stay server-only, with persistent per-device delivery claims to avoid overlapping sends. Deterministic reminders never call AI models because no generated content is needed.
- Scheduled push uses the managed authenticated HTTP callback and Madrid-aware pure reminder functions; device tokens are removed on sign-out to protect shared phones.
