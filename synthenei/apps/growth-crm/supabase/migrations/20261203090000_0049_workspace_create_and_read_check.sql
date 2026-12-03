-- 0049 (F76). Two faults found on live on 3 Dec 2026. Additive: two function definitions, no table or data change.
--  1. create_workspace() and admin_create_tenant() have failed since 0022c made pipeline_stages (pipeline_id, position)
--     DEFERRABLE: "ON CONFLICT DO NOTHING" without a target cannot use a deferrable constraint (SQLSTATE 55000), and
--     seed_workspace_defaults() used it. The stage insert now names its arbiter, (pipeline_id, key).
--  2. The app asks authz.user_can_read() for another user's access (mentions, notifications), but the authz schema is not
--     exposed by the API (HTTP 406). A public wrapper, callable by the service role only.

create or replace function public.seed_workspace_defaults(p_ws uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.pipeline_stages (workspace_id, key, label, position, probability, max_days, is_won, is_lost) values
    (p_ws, 'discovery',      'Discovery',       1, 10, 14, false, false),
    (p_ws, 'demo_scheduled', 'Demo scheduled',  2, 25, 10, false, false),
    (p_ws, 'demo_done',      'Demo done',       3, 40, 14, false, false),
    (p_ws, 'proposal',       'Proposal sent',   4, 60, 14, false, false),
    (p_ws, 'negotiation',    'Negotiation',     5, 80, 21, false, false),
    (p_ws, 'won',            'Won',             6, 100, 999, true, false),
    (p_ws, 'lost',           'Lost',            7, 0, 999, false, true)
  on conflict (pipeline_id, key) do nothing;   -- pipeline_id is filled by the a10_pipeline_stages_defaults trigger
  insert into public.integrations (workspace_id, provider, label, category, direction, status, auth_method) values
    (p_ws, 'zoho_crm',   'Zoho CRM',             'crm',        'both', 'showcase', 'OAuth 2.0 (accounts.zoho.in)'),
    (p_ws, 'hubspot',    'HubSpot',              'crm',        'both', 'showcase', 'OAuth 2.0 / private app token'),
    (p_ws, 'whatsapp',   'WhatsApp Business',    'messaging',  'both', 'showcase', 'System user token'),
    (p_ws, 'linkedin',   'LinkedIn Lead Gen',    'ads',        'in',   'showcase', 'OAuth 2.0'),
    (p_ws, 'meta_ads',   'Meta Ads',             'ads',        'both', 'showcase', 'System user token'),
    (p_ws, 'google_ads', 'Google Ads',           'ads',        'both', 'showcase', 'OAuth 2.0 + developer token'),
    (p_ws, 'ga4',        'Google Analytics 4',   'analytics',  'both', 'showcase', 'Service account'),
    (p_ws, 'mailchimp',  'Mailchimp',            'email',      'in',   'showcase', 'API key / OAuth 2.0'),
    (p_ws, 'gmail',      'Gmail',                'email',      'both', 'showcase', 'OAuth 2.0 (restricted scopes)'),
    (p_ws, 'outlook',    'Outlook',              'email',      'both', 'showcase', 'OAuth 2.0 (Microsoft Graph)'),
    (p_ws, 'calendly',   'Calendly',             'scheduling', 'in',   'showcase', 'OAuth 2.0 / personal token'),
    (p_ws, 'calcom',     'Cal.com',              'scheduling', 'in',   'showcase', 'API key'),
    (p_ws, 'slack',      'Slack',                'automation', 'out',  'showcase', 'Incoming webhook'),
    (p_ws, 'zapier',     'Zapier',               'automation', 'both', 'showcase', 'Signed webhooks'),
    (p_ws, 'make',       'Make',                 'automation', 'both', 'showcase', 'Signed webhooks'),
    (p_ws, 'razorpay',   'Razorpay',             'payments',   'in',   'showcase', 'Key + webhook secret'),
    (p_ws, 'landing',    'Landing page',         'internal',   'in',   'not_configured', 'submit_lead RPC'),
    (p_ws, 'csv',        'CSV import',           'internal',   'in',   'connected', 'User session')
  on conflict do nothing;
$$;
revoke all on function public.seed_workspace_defaults(uuid) from public, anon, authenticated;
grant execute on function public.seed_workspace_defaults(uuid) to service_role;

create or replace function public.user_can_read(p_user uuid, p_ws uuid, p_type text, p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$ select authz.user_can_read(p_user, p_ws, p_type, p_id) $$;
revoke all on function public.user_can_read(uuid, uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.user_can_read(uuid, uuid, text, uuid) to service_role;
