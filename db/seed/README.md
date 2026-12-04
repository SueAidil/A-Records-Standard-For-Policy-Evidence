# Seed users (Ticket 2)

The admin page is deferred after the MVP (ARCHITECTURE.md §15), so test users are added by hand,
on the **dev** branch only. No real people's details are committed here.

1. Create the sign-in account in Neon Auth (Neon Console → Better Auth → Users, or the Neon MCP
   `create_auth_user` tool). Sign-up is disabled, so this is the only way in.
2. Link it to a role and clearance with `users.example.sql` (replace the placeholders).
3. The person sets their own password at `/forgot-password`; nobody else ever sees it.

Suggested test set: one user per role, with mixed clearances so access rules can be checked:

| Role | Clearance |
|---|---|
| admin | RESTRICTED_SYNTHETIC |
| records_officer | INTERNAL |
| policy_officer | PUBLIC |
| evaluator | INTERNAL |
