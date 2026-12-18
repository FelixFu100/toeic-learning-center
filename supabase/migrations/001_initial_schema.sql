-- ============================================================================
-- TOEIC Learning Center — Initial Database Schema (Phase 1 + Phase 2/3 Ready)
-- PostgreSQL / Supabase Migration 001
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. users (Profile linked to auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text not null default 'Learner',
  current_level_estimate int not null default 600,
  target_score int not null default 800,
  exam_date date not null default '2027-02-21',
  profession text default 'Hardware R&D Engineer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. user_settings
-- ----------------------------------------------------------------------------
create table if not exists public.user_settings (
  user_id uuid primary key references public.users(id) on delete cascade,
  daily_new_words_target int not null default 20 check (daily_new_words_target between 5 and 100),
  theme text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  show_ipa boolean not null default true,
  speech_accent text not null default 'en-US' check (speech_accent in ('en-US', 'en-GB')),
  speech_rate numeric(3,2) not null default 0.85 check (speech_rate between 0.65 and 1.25),
  speech_voice_uri text,
  auto_play_audio boolean not null default false,
  timezone text not null default 'Asia/Taipei',
  morning_notify_enabled boolean not null default true,
  morning_notify_time text not null default '08:00',
  evening_notify_enabled boolean not null default true,
  evening_notify_time text not null default '20:30',
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. vocabulary (Shared curated TOEIC bank + personal user words)
-- ----------------------------------------------------------------------------
create table if not exists public.vocabulary (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.users(id) on delete cascade, -- NULL when is_shared = true
  is_shared boolean not null default false,
  word text not null,
  normalized_word text not null,
  ipa text not null default '',
  pos text not null default 'n.',
  meaning_zh text not null,
  example_en text not null default '',
  example_zh text not null default '',
  synonyms text[] not null default '{}',
  confusable_words text[] not null default '{}',
  usage_note text not null default '',
  category text not null default '商務與辦公室',
  tier text not null default 'core' check (tier in ('core', 'business_mid', 'upper_mid', 'collocation')),
  difficulty_level int not null default 700 check (difficulty_level between 500 and 950),
  source text not null default 'curated',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Deduplication: unique normalized_word in shared pool and per owner
create unique index if not exists idx_vocabulary_shared_norm
  on public.vocabulary (normalized_word)
  where is_shared = true;

create unique index if not exists idx_vocabulary_owner_norm
  on public.vocabulary (owner_id, normalized_word)
  where owner_id is not null;

create index if not exists idx_vocabulary_category_tier
  on public.vocabulary (category, tier, difficulty_level);

-- ----------------------------------------------------------------------------
-- 4. vocabulary_forms (Word family variations)
-- ----------------------------------------------------------------------------
create table if not exists public.vocabulary_forms (
  id uuid primary key default gen_random_uuid(),
  vocabulary_id uuid not null references public.vocabulary(id) on delete cascade,
  form_word text not null,
  pos text not null,
  meaning_zh text not null,
  sort_order int not null default 0
);

create index if not exists idx_vocabulary_forms_vocab
  on public.vocabulary_forms (vocabulary_id);

-- ----------------------------------------------------------------------------
-- 5. vocabulary_collocations (Fixed phrases & collocations)
-- ----------------------------------------------------------------------------
create table if not exists public.vocabulary_collocations (
  id uuid primary key default gen_random_uuid(),
  vocabulary_id uuid not null references public.vocabulary(id) on delete cascade,
  phrase_en text not null,
  meaning_zh text not null,
  sort_order int not null default 0
);

create index if not exists idx_vocabulary_collocations_vocab
  on public.vocabulary_collocations (vocabulary_id);

-- ----------------------------------------------------------------------------
-- 6. daily_assignments (Idempotent daily 20-word queue per user & Taipei date)
-- ----------------------------------------------------------------------------
create table if not exists public.daily_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  assignment_date date not null, -- Asia/Taipei YYYY-MM-DD
  vocabulary_ids uuid[] not null default '{}',
  completed_vocabulary_ids uuid[] not null default '{}',
  target_count int not null default 20,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, assignment_date)
);

create index if not exists idx_daily_assignments_user_date
  on public.daily_assignments (user_id, assignment_date desc);

-- ----------------------------------------------------------------------------
-- 7. user_vocabulary_progress (FSRS state + mastery tracking)
-- ----------------------------------------------------------------------------
create table if not exists public.user_vocabulary_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  vocabulary_id uuid not null references public.vocabulary(id) on delete cascade,
  -- FSRS fields
  state int not null default 0, -- 0=New, 1=Learning, 2=Review, 3=Relearning
  stability numeric(10,4) not null default 0,
  difficulty numeric(10,4) not null default 0,
  elapsed_days int not null default 0,
  scheduled_days int not null default 0,
  reps int not null default 0,
  lapses int not null default 0,
  due_at timestamptz not null default now(),
  last_review_at timestamptz,
  -- Learning metadata
  first_learned_at timestamptz,
  consecutive_lapses int not null default 0,
  mastery_level text not null default 'new' check (mastery_level in ('new', 'learning', 'unfamiliar', 'familiar', 'mastered')),
  is_favorite boolean not null default false,
  is_weak boolean not null default false,
  priority_boost int not null default 0,
  rating_history jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id, vocabulary_id)
);

create index if not exists idx_uvp_user_due
  on public.user_vocabulary_progress (user_id, due_at);

create index if not exists idx_uvp_user_weak
  on public.user_vocabulary_progress (user_id, is_weak) where is_weak = true;

-- ----------------------------------------------------------------------------
-- 8. review_logs (Immutable audit log for FSRS analytics & deduplication)
-- ----------------------------------------------------------------------------
create table if not exists public.review_logs (
  id uuid primary key default gen_random_uuid(),
  client_event_id text not null, -- prevents duplicate sync submissions
  user_id uuid not null references public.users(id) on delete cascade,
  vocabulary_id uuid not null references public.vocabulary(id) on delete cascade,
  rating int not null check (rating between 1 and 4), -- 1=Again, 2=Hard, 3=Good, 4=Easy
  state_before int not null,
  stability_after numeric(10,4) not null,
  difficulty_after numeric(10,4) not null,
  scheduled_days int not null default 0,
  duration_ms int not null default 0,
  mode text not null default 'daily', -- daily | due | weak | custom
  reviewed_at timestamptz not null default now(),
  unique (user_id, client_event_id)
);

create index if not exists idx_review_logs_user_time
  on public.review_logs (user_id, reviewed_at desc);

-- ----------------------------------------------------------------------------
-- 9. learning_sessions (Tracks study duration, pause/resume state)
-- ----------------------------------------------------------------------------
create table if not exists public.learning_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  session_date date not null,
  mode text not null default 'daily',
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds int not null default 0,
  cards_reviewed int not null default 0,
  is_completed boolean not null default false,
  resume_state jsonb
);

create index if not exists idx_learning_sessions_user_date
  on public.learning_sessions (user_id, session_date desc);

-- ----------------------------------------------------------------------------
-- 10. questions (Phase 2 Practice Center — Original TOEIC-style Questions)
-- ----------------------------------------------------------------------------
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.users(id) on delete cascade,
  is_shared boolean not null default true,
  question_type text not null, -- vocab_en_zh | vocab_zh_en | listening_word | spelling | pos | collocation | cloze | part5 | part6 | part7
  grammar_point text,          -- e.g. 名詞與冠詞, 詞性辨識, 主詞與動詞一致性
  vocabulary_id uuid references public.vocabulary(id) on delete set null,
  stem_en text not null,
  options jsonb not null,      -- [{ key: 'A', text: '...' }, ...]
  correct_key text not null,
  translation_zh text not null,
  grammar_formula text not null default '',
  pos_analysis text not null default '',
  explanation_zh text not null default '',
  distractor_notes jsonb not null default '{}'::jsonb,
  study_tip text not null default '',
  difficulty_level int not null default 700,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 11. quiz_sessions (Phase 2 Practice Center)
-- ----------------------------------------------------------------------------
create table if not exists public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  quiz_type text not null default 'daily_20',
  total_questions int not null default 20,
  correct_count int not null default 0,
  score_percent numeric(5,2) not null default 0,
  duration_seconds int not null default 0,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

-- ----------------------------------------------------------------------------
-- 12. quiz_answers (Phase 2 Practice Center)
-- ----------------------------------------------------------------------------
create table if not exists public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  quiz_session_id uuid not null references public.quiz_sessions(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  selected_key text not null,
  is_correct boolean not null,
  time_spent_ms int not null default 0,
  answered_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 13. mistake_records (Phase 2 Mistake Notebook & Targeted Drills)
-- ----------------------------------------------------------------------------
create table if not exists public.mistake_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  grammar_point text,
  error_reason text,
  times_wrong int not null default 1,
  resolved boolean not null default false,
  last_wrong_at timestamptz not null default now(),
  unique (user_id, question_id)
);

-- ----------------------------------------------------------------------------
-- 14. notification_subscriptions (Web Push endpoints per device)
-- ----------------------------------------------------------------------------
create table if not exists public.notification_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  device_label text default 'Web Device',
  platform text default 'unknown',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
alter table public.users enable row level security;
alter table public.user_settings enable row level security;
alter table public.vocabulary enable row level security;
alter table public.vocabulary_forms enable row level security;
alter table public.vocabulary_collocations enable row level security;
alter table public.daily_assignments enable row level security;
alter table public.user_vocabulary_progress enable row level security;
alter table public.review_logs enable row level security;
alter table public.learning_sessions enable row level security;
alter table public.questions enable row level security;
alter table public.quiz_sessions enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.mistake_records enable row level security;
alter table public.notification_subscriptions enable row level security;

-- Users & Settings
create policy "Users select own profile" on public.users for select using (auth.uid() = id);
create policy "Users insert own profile" on public.users for insert with check (auth.uid() = id);
create policy "Users update own profile" on public.users for update using (auth.uid() = id);

create policy "Settings own access" on public.user_settings for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Vocabulary: shared readable by all authenticated users, personal owned by user
create policy "Vocabulary read shared or own" on public.vocabulary for select
  using (is_shared = true or auth.uid() = owner_id);
create policy "Vocabulary insert own" on public.vocabulary for insert
  with check (is_shared = false and auth.uid() = owner_id);
create policy "Vocabulary update own" on public.vocabulary for update
  using (is_shared = false and auth.uid() = owner_id);
create policy "Vocabulary delete own" on public.vocabulary for delete
  using (is_shared = false and auth.uid() = owner_id);

create policy "Vocab forms read via parent" on public.vocabulary_forms for select
  using (exists (
    select 1 from public.vocabulary v
    where v.id = vocabulary_id and (v.is_shared = true or v.owner_id = auth.uid())
  ));
create policy "Vocab forms write own" on public.vocabulary_forms for all
  using (exists (
    select 1 from public.vocabulary v
    where v.id = vocabulary_id and v.is_shared = false and v.owner_id = auth.uid()
  ));

create policy "Vocab collocations read via parent" on public.vocabulary_collocations for select
  using (exists (
    select 1 from public.vocabulary v
    where v.id = vocabulary_id and (v.is_shared = true or v.owner_id = auth.uid())
  ));
create policy "Vocab collocations write own" on public.vocabulary_collocations for all
  using (exists (
    select 1 from public.vocabulary v
    where v.id = vocabulary_id and v.is_shared = false and v.owner_id = auth.uid()
  ));

-- User-scoped tables
create policy "Daily assignments own" on public.daily_assignments for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Progress own" on public.user_vocabulary_progress for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Review logs own" on public.review_logs for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Learning sessions own" on public.learning_sessions for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Questions read shared or own" on public.questions for select
  using (is_shared = true or auth.uid() = owner_id);
create policy "Questions write own" on public.questions for all
  using (is_shared = false and auth.uid() = owner_id);

create policy "Quiz sessions own" on public.quiz_sessions for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Quiz answers own" on public.quiz_answers for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Mistake records own" on public.mistake_records for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Notification subscriptions own" on public.notification_subscriptions for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- Auto-create user profile & settings on Supabase Auth signup
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- Idempotent Server-side Daily Assignment RPC (08:00 Asia/Taipei)
-- Picks 8 core + 5 business_mid + 4 upper_mid + 3 collocation (scaled by target)
-- Never duplicates already learned or previously assigned words.
-- ============================================================================
create or replace function public.assign_daily_vocabulary(
  p_user_id uuid,
  p_date date default (timezone('Asia/Taipei', now()))::date
)
returns public.daily_assignments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.daily_assignments;
  v_target int := 20;
  v_core_n int;
  v_mid_n int;
  v_upper_n int;
  v_colloc_n int;
  v_selected uuid[] := '{}';
  v_extra uuid[] := '{}';
begin
  -- Idempotency check: if already created for this date, return immediately
  select * into v_existing
  from public.daily_assignments
  where user_id = p_user_id and assignment_date = p_date;

  if found then
    return v_existing;
  end if;

  select coalesce(daily_new_words_target, 20) into v_target
  from public.user_settings
  where user_id = p_user_id;

  v_core_n := greatest(1, round(v_target * 0.40));
  v_mid_n := greatest(1, round(v_target * 0.25));
  v_upper_n := greatest(1, round(v_target * 0.20));
  v_colloc_n := greatest(0, v_target - v_core_n - v_mid_n - v_upper_n);

  with excluded as (
    select vocabulary_id from public.user_vocabulary_progress where user_id = p_user_id and first_learned_at is not null
    union
    select unnest(vocabulary_ids) from public.daily_assignments where user_id = p_user_id
  ),
  pool as (
    select v.id, v.tier, v.created_at
    from public.vocabulary v
    where (v.is_shared = true or v.owner_id = p_user_id)
      and v.id not in (select vocabulary_id from excluded)
  ),
  picked as (
    (select id from pool where tier = 'core' order by created_at asc, id asc limit v_core_n)
    union all
    (select id from pool where tier = 'business_mid' order by created_at asc, id asc limit v_mid_n)
    union all
    (select id from pool where tier = 'upper_mid' order by created_at asc, id asc limit v_upper_n)
    union all
    (select id from pool where tier = 'collocation' order by created_at asc, id asc limit v_colloc_n)
  )
  select coalesce(array_agg(id), '{}') into v_selected from picked;

  -- Backfill from remaining unseen words if any tier had fewer items
  if coalesce(array_length(v_selected, 1), 0) < v_target then
    with excluded as (
      select vocabulary_id from public.user_vocabulary_progress where user_id = p_user_id and first_learned_at is not null
      union
      select unnest(vocabulary_ids) from public.daily_assignments where user_id = p_user_id
      union
      select unnest(v_selected)
    )
    select coalesce(array_agg(id), '{}') into v_extra
    from (
      select v.id
      from public.vocabulary v
      where (v.is_shared = true or v.owner_id = p_user_id)
        and v.id not in (select vocabulary_id from excluded)
      order by v.created_at asc, v.id asc
      limit (v_target - coalesce(array_length(v_selected, 1), 0))
    ) t;

    v_selected := v_selected || v_extra;
  end if;

  insert into public.daily_assignments (user_id, assignment_date, vocabulary_ids, target_count)
  values (p_user_id, p_date, v_selected, v_target)
  on conflict (user_id, assignment_date) do nothing
  returning * into v_existing;

  if not found then
    select * into v_existing
    from public.daily_assignments
    where user_id = p_user_id and assignment_date = p_date;
  end if;

  return v_existing;
end;
$$;
