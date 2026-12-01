-- 0046 lead intake hardening (AUD-151: SEC-006, BE-021, BE-022). NOT APPLIED by the author: the owner applies it (owner yes needed).
--
-- Problems closed:
--   SEC-006  anon could call public.submit_lead() directly with the publishable key: no CAPTCHA, no per-address limit.
--   BE-021   lookup-then-insert race: concurrent submissions of one address hit the unique index and failed with a unique violation.
--   BE-022   the throttle raised an error after 300 submissions per workspace in 10 minutes, so one flood locked every real visitor out,
--            and 5 per email per hour let a stranger lock the owner of an address out.
--
-- What changes:
--   * submit_lead: EXECUTE only for service_role (revoked from public, anon, authenticated). The only door is the server route
--     POST /api/public/leads (Turnstile + per-IP DB limiter, src/lib/leads/public-intake.ts). The legacy apps/lawsome-landing /api/leads
--     route falls back to the service key when the anon call is refused.
--   * submit_lead body: INSERT ... ON CONFLICT DO NOTHING for leads and accounts; the workspace-wide throttle is gone; the per-email limit
--     no longer raises, it returns the existing lead id and writes nothing.
--
-- Order: the app that calls through the service key is already deployed in both states (it feature-detects: service key when set, anon
-- key otherwise), so this file can be applied before or after the Turnstile keys are set. A form still posting with only the anon key
-- (static export of lawsome-landing) stops working once this is applied: point it at /api/public/leads first.
-- Requires 0032 (the 20-argument signature). ROLLBACK: supabase/rollback/0046_down.sql.

create or replace function public.submit_lead(
  p_workspace          text,
  p_full_name          text,
  p_email              text,
  p_phone              text default null,
  p_firm_name          text default null,
  p_role_title         text default null,
  p_city               text default null,
  p_district           text default null,
  p_practice_area      text default null,
  p_consent_followup   boolean default false,
  p_consent_whatsapp   boolean default false,
  p_consent_marketing  boolean default false,
  p_notice_version     text default 'v1',
  p_utm                jsonb default '{}',
  p_click_ids          jsonb default '{}',
  p_anon_id            text default null,
  p_landing_path       text default null,
  p_form_id            text default null,   -- evidence (0032): which form version the person saw
  p_ip_hash            text default null,   -- evidence: HMAC-SHA256 hex of the client address, computed by the caller; never the address
  p_ua_class           text default null    -- evidence: coarse user-agent class (mobile, desktop, tablet, bot, unknown)
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  w          public.workspaces;
  v_name     text := trim(p_full_name);
  v_email    text := lower(trim(p_email));
  v_phone    text := nullif(regexp_replace(coalesce(p_phone,''), '[^0-9+]', '', 'g'), '');
  v_firm     text := nullif(trim(p_firm_name), '');
  v_role     text := nullif(trim(p_role_title), '');
  v_city     text := nullif(trim(p_city), '');
  v_district text := nullif(trim(p_district), '');
  v_practice text := nullif(trim(p_practice_area), '');
  v_path     text := left(nullif(trim(p_landing_path), ''), 300);
  v_anon     text := nullif(trim(p_anon_id), '');
  v_notice   text := coalesce(nullif(trim(p_notice_version), ''), 'v1');
  v_notice_sha text;
  v_form     text := case when p_form_id ~ '^[A-Za-z0-9_./@:-]{1,80}$' then p_form_id end;
  v_ip_hash  text := case when p_ip_hash ~ '^[a-f0-9]{64}$' then p_ip_hash end;
  v_ua       text := case when p_ua_class in ('mobile', 'desktop', 'tablet', 'bot', 'unknown') then p_ua_class end;
  v_nv_ver   text;
  v_nv_sha   text;
  v_utm      jsonb := '{}';
  v_clicks   jsonb := '{}';
  v_src      text;
  v_med      text;
  v_subject  text;
  v_lead     uuid;
  v_account  uuid;
  v_campaign uuid;
  v_channel  public.channel_kind;
  v_personal boolean;
  v_factors  jsonb := '[]';
  v_score    int := 0;
  v_repeat   boolean := false;
begin
  select ws.* into w from public.workspaces ws join public.tenants t on t.id = ws.tenant_id
   where (ws.slug = p_workspace or ws.id::text = p_workspace)
     and ws.lead_intake_enabled and ws.archived_at is null and t.status = 'active';
  if w.id is null then raise exception 'unknown workspace' using errcode = '22023'; end if;

  -- PRIV-013: the notice label is not trusted. Resolve it against the tenant's published notice_versions: a known label keeps its text hash,
  -- an unknown label falls back to the newest published version; a tenant that has published nothing keeps the label with no hash.
  select nv.version, nv.text_sha256 into v_nv_ver, v_nv_sha from public.notice_versions nv
   where nv.tenant_id = w.tenant_id and nv.version = v_notice order by nv.published_at desc limit 1;
  if v_nv_sha is null then
    select nv.version, nv.text_sha256 into v_nv_ver, v_nv_sha from public.notice_versions nv
     where nv.tenant_id = w.tenant_id order by nv.published_at desc limit 1;
  end if;
  if v_nv_sha is not null then v_notice := v_nv_ver; v_notice_sha := v_nv_sha; end if;

  -- validation (mirrors apps/lawsome-landing/src/app/api/leads/route.ts)
  if v_name is null or length(v_name) not between 2 and 120 then
    raise exception 'invalid name' using errcode = '22023'; end if;
  if v_email is null or length(v_email) > 160 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then
    raise exception 'invalid email' using errcode = '22023'; end if;
  if v_phone is not null and v_phone !~ '^\+?[0-9]{8,15}$' then
    raise exception 'invalid phone' using errcode = '22023'; end if;
  if length(coalesce(v_firm,'')) > 160 or length(coalesce(v_role,'')) > 80
     or length(coalesce(v_city,'')) > 80 or length(coalesce(v_district,'')) > 80
     or length(coalesce(v_practice,'')) > 80 or length(v_notice) > 20
     or (v_anon is not null and length(v_anon) not between 8 and 64) then
    raise exception 'field too long' using errcode = '22023'; end if;
  if v_role is not null and v_role not in ('Managing partner / owner','Senior advocate / practice head',
       'Associate / lawyer','Legal operations / admin','Other') then
    raise exception 'invalid role' using errcode = '22023'; end if;
  v_district := initcap(v_district);
  if v_district is not null and v_district not in ('Ariyalur','Chengalpattu','Chennai','Coimbatore',
       'Cuddalore','Dharmapuri','Dindigul','Erode','Kallakurichi','Kanchipuram','Kanniyakumari','Karur','Krishnagiri',
       'Madurai','Mayiladuthurai','Nagapattinam','Namakkal','Nilgiris','Perambalur','Pudukkottai','Ramanathapuram',
       'Ranipet','Salem','Sivaganga','Tenkasi','Thanjavur','Theni','Thoothukudi','Tiruchirappalli','Tirunelveli',
       'Tirupathur','Tiruppur','Tiruvallur','Tiruvannamalai','Tiruvarur','Vellore','Viluppuram','Virudhunagar','Puducherry',
       -- Kerala pilot workspace
       'Thiruvananthapuram','Kollam','Pathanamthitta','Alappuzha','Kottayam','Idukki','Ernakulam','Thrissur',
       'Palakkad','Malappuram','Kozhikode','Wayanad','Kannur','Kasaragod') then
    v_district := null;
  end if;
  if not coalesce(p_consent_followup, false) then
    raise exception 'consent for demo follow-up is required' using errcode = '22023'; end if;
  if pg_column_size(p_utm) > 2000 or pg_column_size(p_click_ids) > 1000 then
    raise exception 'payload too large' using errcode = '22023'; end if;

  -- keep only whitelisted, string-valued keys (accepts "source" or "utm_source")
  if jsonb_typeof(p_utm) = 'object' then
    select coalesce(jsonb_object_agg(k, left(v, 120)), '{}') into v_utm
      from (select regexp_replace(key, '^utm_', '') k, value #>> '{}' v from jsonb_each(p_utm)
             where jsonb_typeof(value) = 'string') s
     where k in ('source','medium','campaign','term','content') and length(v) > 0;
  end if;
  if jsonb_typeof(p_click_ids) = 'object' then
    select coalesce(jsonb_object_agg(key, left(value #>> '{}', 200)), '{}') into v_clicks
      from jsonb_each(p_click_ids)
     where key in ('gclid','fbclid','li_fat_id','msclkid') and jsonb_typeof(value) = 'string';
  end if;

  -- throttle (non-lockable, AUD-151): nothing raises and nothing is counted per workspace, so a flood cannot lock the workspace, and a
  -- stranger cannot lock the owner of an address out. A mailbox that already submitted 5 times in the last hour is answered with its
  -- existing lead id and nothing more is written. The per-address limit lives in the server route (public.rate_limit_hit, keyed by IP).
  select l.id into v_lead from public.leads l
   where l.workspace_id = w.id and lower(l.email) = v_email and l.deleted_at is null;
  if v_lead is not null and (select count(*) from public.lead_events e
       where e.lead_id = v_lead and e.event_name = 'form_submit' and e.occurred_at > now() - interval '1 hour') >= 5 then
    return v_lead;
  end if;

  v_subject  := encode(sha256(convert_to(v_email, 'UTF8')), 'hex');
  v_personal := split_part(v_email, '@', 2) in ('gmail.com','googlemail.com','yahoo.com','yahoo.co.in','outlook.com',
                  'hotmail.com','live.com','rediffmail.com','icloud.com','proton.me','protonmail.com');
  v_src := lower(coalesce(v_utm->>'source', ''));
  v_med := lower(coalesce(v_utm->>'medium', ''));
  v_channel := case
                 when v_src = 'linkedin' then 'linkedin'
                 when v_src in ('facebook','instagram','meta','fb','ig') then 'meta'
                 when v_src in ('google','gads','adwords') then
                   case when v_med in ('cpc','paid','ppc','search') or v_src <> 'google' then 'google_ads' else 'organic' end
                 when v_src = 'whatsapp' then 'whatsapp'
                 when v_src in ('email','mailchimp','newsletter') or v_med = 'email' then 'email'
                 when v_src = 'referral' or v_med = 'referral' then 'referral'
                 when v_src in ('event','webinar') then 'event'
                 when v_src = '' then 'direct'
                 else 'other'
               end::public.channel_kind;
  select id into v_campaign from public.campaigns where workspace_id = w.id and utm_campaign = v_utm->>'campaign';

  -- transparent rule-based score (never presented as an AI prediction)
  select coalesce(jsonb_agg(jsonb_build_object('factor', f, 'label', l, 'points', p)), '[]'), coalesce(sum(p), 0)
    into v_factors, v_score
    from (values
      ('role_owner',     'Managing partner / owner',        40, v_role = 'Managing partner / owner'),
      ('role_senior',    'Senior advocate / practice head', 25, v_role = 'Senior advocate / practice head'),
      ('role_associate', 'Associate / lawyer',              10, v_role = 'Associate / lawyer'),
      ('work_email',     'Work email domain',               15, not v_personal),
      ('phone_given',    'Phone number shared',              5, v_phone is not null),
      ('whatsapp_optin', 'WhatsApp opt-in',                  5, coalesce(p_consent_whatsapp, false))
    ) x(f, l, p, hit)
   where hit;

  -- atomic upsert (AUD-151): both inserts are ON CONFLICT DO NOTHING against the live unique indexes (leads: workspace + lower(email);
  -- accounts: workspace + lower(name) + lower(city)), so 20 concurrent submissions of one address give one lead and no unique violation.
  if v_lead is null and v_firm is not null and length(v_firm) > 1 then   -- accounts only for new leads (anti-spam)
    insert into public.accounts (workspace_id, name, city, district)
    values (w.id, v_firm, v_city, v_district)
    on conflict (workspace_id, lower(name), lower(coalesce(city, ''))) where deleted_at is null do nothing
    returning id into v_account;
    if v_account is null then
      select id into v_account from public.accounts
       where workspace_id = w.id and lower(name) = lower(v_firm)
         and lower(coalesce(city,'')) = lower(coalesce(v_city,'')) and deleted_at is null;
    end if;
  end if;

  if v_lead is null then
    insert into public.leads (workspace_id, full_name, email, phone, role_title, firm_name, account_id, city, district,
                              practice_area, personal_email, campaign_id, first_touch_channel, first_touch_campaign,
                              last_touch_channel, last_touch_campaign, utm, click_ids, landing_path, source,
                              consent_demo_followup, consent_whatsapp, consent_marketing, score, score_factors)
    values (w.id, v_name, v_email, v_phone, v_role, v_firm, v_account, v_city, v_district, v_practice, v_personal,
            v_campaign, v_channel, v_utm->>'campaign', v_channel, v_utm->>'campaign', v_utm, v_clicks, v_path,
            'landing', true, coalesce(p_consent_whatsapp,false), coalesce(p_consent_marketing,false),
            least(v_score, 100), v_factors)
    on conflict (workspace_id, lower(email)) where deleted_at is null and email is not null do nothing
    returning id into v_lead;
    if v_lead is null then   -- a concurrent submission won the insert: it is now a repeat of that lead
      select l.id into v_lead from public.leads l where l.workspace_id = w.id and lower(l.email) = v_email and l.deleted_at is null;
      if v_lead is null then raise exception 'lead upsert failed' using errcode = 'XX000'; end if;
      v_repeat := true;
    end if;
  else
    v_repeat := true;
  end if;
  if v_repeat then
    -- repeat submission: keep first touch, refresh last touch. The consent flags are NOT touched here (PRIV-012): they follow consent_log
    -- through the trigger in 0032, so a person who withdrew is only re-opted-in by a new granted row below.
    update public.leads
       set last_touch_channel = v_channel, last_touch_campaign = v_utm->>'campaign',
           phone = coalesce(phone, v_phone)
     where id = v_lead;
  end if;

  insert into public.lead_events (workspace_id, lead_id, anon_id, event_name, utm, path)
  values (w.id, v_lead, v_anon, 'form_submit', v_utm, v_path);
  if v_anon is not null then
    update public.lead_events set lead_id = v_lead
     where workspace_id = w.id and anon_id = v_anon and lead_id is null;
  end if;

  insert into public.consent_log (workspace_id, lead_id, subject_ref, purpose, action, notice_version, captured_via, notice_sha256, form_id, ip_hash, ua_class)
  select w.id, v_lead, v_subject, x.purpose, 'granted', v_notice, 'landing_form', v_notice_sha, v_form, v_ip_hash, v_ua
    from (values ('demo_followup'::public.consent_purpose, true),
                 ('whatsapp'::public.consent_purpose, coalesce(p_consent_whatsapp,false)),
                 ('marketing_email'::public.consent_purpose, coalesce(p_consent_marketing,false))) x(purpose, given)
   where x.given;

  return v_lead;
end $$;

revoke all on function public.submit_lead(text, text, text, text, text, text, text, text, text, boolean, boolean, boolean, text, jsonb, jsonb, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_lead(text, text, text, text, text, text, text, text, text, boolean, boolean, boolean, text, jsonb, jsonb, text, text, text, text, text) to service_role;
