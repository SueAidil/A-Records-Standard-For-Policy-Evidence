-- Link Neon Auth accounts to app roles. Run on the DEV branch only.
-- auth_user_id = neon_auth."user".id for that email.
INSERT INTO users (auth_user_id, name, email, role, clearance)
SELECT u.id::text, u.name, u.email, v.role::role, v.clearance::classification
FROM (VALUES
  ('<admin-email>',     'admin',           'RESTRICTED_SYNTHETIC'),
  ('<records-email>',   'records_officer', 'INTERNAL'),
  ('<policy-email>',    'policy_officer',  'PUBLIC'),
  ('<evaluator-email>', 'evaluator',       'INTERNAL')
) AS v(email, role, clearance)
JOIN neon_auth."user" u ON lower(u.email) = lower(v.email)
ON CONFLICT (email) DO UPDATE SET auth_user_id = EXCLUDED.auth_user_id, role = EXCLUDED.role, clearance = EXCLUDED.clearance;
