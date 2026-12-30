-- =============================================================================
-- Q.G. GCM 2027 — Schema Inicial v3.0 (Multi-Usuario, IA Segura e Turmas)
-- Execute este arquivo no SQL Editor do seu projeto Supabase.
-- Todas as tabelas possuem RLS (Row Level Security) ativado.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. FUNCAO UTILITARIA: updated_at automatico
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. TABELAS
-- -----------------------------------------------------------------------------

-- 2.1 Perfis publicos (sem e-mail nem dados financeiros)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Candidato',
  initials text not null default 'GC',
  target_exam text not null default 'ambos',
  banca text not null default 'geral',
  role text not null default 'user' check (role in ('user', 'admin')),
  routine_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.2 Estado completo do app por usuario (versionado, sem chaves privadas)
create table if not exists public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version integer not null default 3,
  state_json jsonb not null default '{}'::jsonb check (jsonb_typeof(state_json) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.3 Logs diarios (alimentam graficos e ranking semanal no servidor)
create table if not exists public.study_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  minutes integer not null default 0 check (minutes >= 0 and minutes <= 1440),
  questions integer not null default 0 check (questions >= 0 and questions <= 1000),
  correct integer not null default 0 check (correct >= 0 and correct <= questions),
  cards integer not null default 0 check (cards >= 0 and cards <= 1000),
  taf_sessions integer not null default 0 check (taf_sessions >= 0 and taf_sessions <= 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

-- 2.4 Conversas sincronizadas com Mentor IA
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Conversa',
  messages jsonb not null default '[]'::jsonb check (jsonb_typeof(messages) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.5 Controle de cota diaria de IA (escrita exclusiva via Edge Function / service_role)
create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  provider text not null,
  model text not null,
  tokens_est integer not null default 0 check (tokens_est >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.6 Grupos privados de estudo
create table if not exists public.study_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 2 and char_length(name) <= 80),
  invite_code text not null unique check (char_length(invite_code) >= 6 and char_length(invite_code) <= 16),
  weekly_questions_goal integer not null default 600 check (weekly_questions_goal >= 50 and weekly_questions_goal <= 50000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.7 Membros dos grupos
create table if not exists public.group_members (
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_role text not null default 'member' check (member_role in ('owner', 'moderator', 'member')),
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- 2.8 Questoes compartilhadas da turma
create table if not exists public.shared_questions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  subject_id text not null default 'lei13022',
  subject text not null default 'Geral',
  difficulty text not null default 'Média',
  law_ref text not null default '',
  statement text not null check (char_length(trim(statement)) >= 10),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) >= 2),
  answer_index integer not null check (answer_index >= 0 and answer_index < 6),
  explanation text not null default '',
  upvotes integer not null default 0 check (upvotes >= 0),
  report_count integer not null default 0 check (report_count >= 0),
  status text not null default 'active' check (status in ('active', 'flagged', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.9 Flashcards compartilhados da turma
create table if not exists public.shared_flashcards (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  subject_id text not null default 'port',
  subject text not null default 'Geral',
  front text not null check (char_length(trim(front)) >= 3),
  back text not null check (char_length(trim(back)) >= 1),
  upvotes integer not null default 0 check (upvotes >= 0),
  report_count integer not null default 0 check (report_count >= 0),
  status text not null default 'active' check (status in ('active', 'flagged', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.10 Votos e denuncias (previne voto duplo)
create table if not exists public.shared_content_votes (
  content_type text not null check (content_type in ('question', 'flashcard')),
  content_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  vote_type text not null check (vote_type in ('upvote', 'report')),
  reason text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (content_type, content_id, user_id, vote_type)
);

-- 2.11 Desafios semanais da turma
create table if not exists public.group_challenges (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups(id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 3),
  week_start date not null default current_date,
  week_end date not null default (current_date + 7),
  questions_snapshot jsonb not null check (jsonb_typeof(questions_snapshot) = 'array' and jsonb_array_length(questions_snapshot) >= 1),
  created_by uuid references auth.users(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.12 Tentativa oficial unica por usuario em cada desafio
create table if not exists public.challenge_attempts (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.group_challenges(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  correct integer not null default 0 check (correct >= 0),
  total integer not null check (total >= 1 and correct <= total),
  duration_sec integer not null default 0 check (duration_sec >= 0),
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (challenge_id, user_id)
);

-- 2.13 Avisos e atualizacoes de edital (publicados por admin)
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) >= 3),
  body text not null default '',
  level text not null default 'info' check (level in ('info', 'warn', 'urgent')),
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. INDICES
-- -----------------------------------------------------------------------------
create index if not exists idx_study_logs_user_date on public.study_logs (user_id, log_date desc);
create index if not exists idx_ai_conversations_user on public.ai_conversations (user_id, updated_at desc);
create index if not exists idx_ai_usage_logs_user_time on public.ai_usage_logs (user_id, created_at desc);
create index if not exists idx_group_members_user on public.group_members (user_id);
create index if not exists idx_shared_q_group_status on public.shared_questions (group_id, status, created_at desc);
create index if not exists idx_shared_fc_group_status on public.shared_flashcards (group_id, status, created_at desc);
create index if not exists idx_challenges_group on public.group_challenges (group_id, created_at desc);
create index if not exists idx_attempts_challenge on public.challenge_attempts (challenge_id, correct desc, duration_sec asc);
create index if not exists idx_announcements_active on public.announcements (active, created_at desc);

-- -----------------------------------------------------------------------------
-- 4. TRIGGERS updated_at E SEGURANCA DE ROLE
-- -----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles', 'user_state', 'study_logs', 'ai_conversations', 'ai_usage_logs',
    'study_groups', 'group_members', 'shared_questions', 'shared_flashcards',
    'shared_content_votes', 'group_challenges', 'challenge_attempts', 'announcements'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()', tbl, tbl);
  end loop;
end;
$$;

-- Cria perfil automaticamente ao cadastrar usuario
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_init text;
begin
  v_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(coalesce(new.email, 'Candidato'), '@', 1));
  v_init := upper(left(regexp_replace(v_name, '[^a-zA-ZÀ-ÿ0-9]', '', 'g'), 2));
  if v_init = '' then v_init := 'GC'; end if;

  insert into public.profiles (id, display_name, initials, role)
  values (new.id, v_name, v_init, 'user')
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Bloqueia auto-promocao de role pelo proprio usuario
create or replace function public.prevent_role_self_escalation()
returns trigger
language plpgsql
as $$
begin
  if new.role is distinct from old.role then
    if current_setting('role', true) = 'authenticated' then
      raise exception 'Nao e permitido alterar o proprio papel (role).';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_lock_role on public.profiles;
create trigger trg_profiles_lock_role
  before update on public.profiles
  for each row execute function public.prevent_role_self_escalation();

-- -----------------------------------------------------------------------------
-- 5. HELPERS SECURITY DEFINER (evitam recursao em RLS)
-- -----------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_group_manager(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group_id
      and user_id = auth.uid()
      and member_role in ('owner', 'moderator')
  ) or public.is_admin();
$$;

-- -----------------------------------------------------------------------------
-- 6. RPCs SEGURAS DE NEGOCIO E RANKING
-- -----------------------------------------------------------------------------

-- 6.1 Criar grupo privado com codigo unico GCM-XXXX
create or replace function public.create_study_group(
  p_name text,
  p_weekly_goal integer default 600
)
returns public.study_groups
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_group public.study_groups;
  v_attempts integer := 0;
begin
  if v_uid is null then
    raise exception 'Usuario nao autenticado.';
  end if;

  loop
    v_code := 'GCM-' || upper(substr(encode(gen_random_bytes(3), 'hex'), 1, 4));
    exit when not exists (select 1 from public.study_groups where invite_code = v_code);
    v_attempts := v_attempts + 1;
    if v_attempts > 15 then
      v_code := 'GCM-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6));
      exit;
    end if;
  end loop;

  insert into public.study_groups (name, invite_code, weekly_questions_goal, created_by)
  values (trim(p_name), v_code, greatest(50, least(50000, coalesce(p_weekly_goal, 600))), v_uid)
  returning * into v_group;

  insert into public.group_members (group_id, user_id, member_role)
  values (v_group.id, v_uid, 'owner')
  on conflict do nothing;

  return v_group;
end;
$$;

-- 6.2 Entrar em grupo via codigo de convite
create or replace function public.join_group_by_code(p_code text)
returns public.study_groups
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_group public.study_groups;
begin
  if v_uid is null then
    raise exception 'Usuario nao autenticado.';
  end if;

  select * into v_group
  from public.study_groups
  where upper(invite_code) = upper(trim(p_code));

  if v_group.id is null then
    raise exception 'Codigo de convite nao encontrado.';
  end if;

  insert into public.group_members (group_id, user_id, member_role)
  values (v_group.id, v_uid, 'member')
  on conflict (group_id, user_id) do nothing;

  return v_group;
end;
$$;

-- 6.3 Ranking semanal justo (ultimos 7 dias com teto diario anti-spam)
create or replace function public.get_group_weekly_ranking(p_group_id uuid)
returns table (
  user_id uuid,
  display_name text,
  initials text,
  week_minutes integer,
  week_questions integer,
  week_correct integer,
  week_cards integer,
  week_taf integer,
  streak_days integer,
  score integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_group_member(p_group_id) and not public.is_admin() then
    raise exception 'Acesso negado ao ranking deste grupo.';
  end if;

  return query
  with members as (
    select gm.user_id, p.display_name, p.initials
    from public.group_members gm
    join public.profiles p on p.id = gm.user_id
    where gm.group_id = p_group_id
  ),
  capped_logs as (
    select
      sl.user_id,
      least(sl.minutes, 360) as min_c,
      least(sl.questions, 150) as q_c,
      least(sl.correct, least(sl.questions, 150)) as cor_c,
      least(sl.cards, 120) as card_c,
      least(sl.taf_sessions, 2) as taf_c
    from public.study_logs sl
    where sl.log_date >= (current_date - 6)
      and sl.user_id in (select m.user_id from members m)
  ),
  agg as (
    select
      cl.user_id,
      coalesce(sum(cl.min_c), 0)::integer as wm,
      coalesce(sum(cl.q_c), 0)::integer as wq,
      coalesce(sum(cl.cor_c), 0)::integer as wc,
      coalesce(sum(cl.card_c), 0)::integer as wcd,
      coalesce(sum(cl.taf_c), 0)::integer as wt
    from capped_logs cl
    group by cl.user_id
  ),
  streaks as (
    select
      m.user_id,
      coalesce((
        select count(*)::integer
        from (
          select sl.log_date,
                 (current_date - sl.log_date) - row_number() over (order by sl.log_date desc) + 1 as grp
          from public.study_logs sl
          where sl.user_id = m.user_id
            and (sl.minutes > 0 or sl.questions > 0 or sl.cards > 0 or sl.taf_sessions > 0)
            and sl.log_date <= current_date
        ) s
        where s.grp = 0 or s.grp = 1
      ), 0) as st_days
    from members m
  )
  select
    m.user_id,
    m.display_name,
    m.initials,
    coalesce(a.wm, 0) as week_minutes,
    coalesce(a.wq, 0) as week_questions,
    coalesce(a.wc, 0) as week_correct,
    coalesce(a.wcd, 0) as week_cards,
    coalesce(a.wt, 0) as week_taf,
    coalesce(st.st_days, 0) as streak_days,
    (
      coalesce(a.wm, 0)
      + (coalesce(a.wq, 0) * 2)
      + (coalesce(a.wc, 0) * 2)
      + coalesce(a.wcd, 0)
      + (coalesce(a.wt, 0) * 40)
    )::integer as score
  from members m
  left join agg a on a.user_id = m.user_id
  left join streaks st on st.user_id = m.user_id
  order by score desc, week_questions desc, m.display_name asc;
end;
$$;

-- 6.4 Progresso coletivo da semana
create or replace function public.get_group_collective_progress(p_group_id uuid)
returns table (
  total_questions integer,
  total_minutes integer,
  member_count integer,
  weekly_questions_goal integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_group_member(p_group_id) and not public.is_admin() then
    raise exception 'Acesso negado.';
  end if;

  return query
  select
    coalesce((
      select sum(least(sl.questions, 150))::integer
      from public.study_logs sl
      join public.group_members gm on gm.user_id = sl.user_id
      where gm.group_id = p_group_id and sl.log_date >= (current_date - 6)
    ), 0) as total_questions,
    coalesce((
      select sum(least(sl.minutes, 360))::integer
      from public.study_logs sl
      join public.group_members gm on gm.user_id = sl.user_id
      where gm.group_id = p_group_id and sl.log_date >= (current_date - 6)
    ), 0) as total_minutes,
    (select count(*)::integer from public.group_members where group_id = p_group_id) as member_count,
    (select sg.weekly_questions_goal from public.study_groups sg where sg.id = p_group_id) as weekly_questions_goal;
end;
$$;

-- 6.5 Votar / denunciar conteudo compartilhado (auto-flag com >= 2 denuncias)
create or replace function public.vote_shared_content(
  p_content_type text,
  p_content_id uuid,
  p_vote_type text,
  p_reason text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_group_id uuid;
  v_exists boolean;
  v_up integer := 0;
  v_rep integer := 0;
begin
  if v_uid is null then raise exception 'Nao autenticado.'; end if;
  if p_content_type not in ('question', 'flashcard') then raise exception 'Tipo invalido.'; end if;
  if p_vote_type not in ('upvote', 'report') then raise exception 'Voto invalido.'; end if;

  if p_content_type = 'question' then
    select group_id into v_group_id from public.shared_questions where id = p_content_id;
  else
    select group_id into v_group_id from public.shared_flashcards where id = p_content_id;
  end if;

  if v_group_id is null or not public.is_group_member(v_group_id) then
    raise exception 'Conteudo inacessivel.';
  end if;

  select exists(
    select 1 from public.shared_content_votes
    where content_type = p_content_type and content_id = p_content_id and user_id = v_uid and vote_type = p_vote_type
  ) into v_exists;

  if v_exists and p_vote_type = 'upvote' then
    delete from public.shared_content_votes
    where content_type = p_content_type and content_id = p_content_id and user_id = v_uid and vote_type = 'upvote';
  elsif not v_exists then
    insert into public.shared_content_votes (content_type, content_id, user_id, vote_type, reason)
    values (p_content_type, p_content_id, v_uid, p_vote_type, left(coalesce(p_reason, ''), 240));
  end if;

  select count(*)::integer into v_up
  from public.shared_content_votes
  where content_type = p_content_type and content_id = p_content_id and vote_type = 'upvote';

  select count(*)::integer into v_rep
  from public.shared_content_votes
  where content_type = p_content_type and content_id = p_content_id and vote_type = 'report';

  if p_content_type = 'question' then
    update public.shared_questions
    set upvotes = v_up,
        report_count = v_rep,
        status = case when status = 'active' and v_rep >= 2 then 'flagged' else status end
    where id = p_content_id;
  else
    update public.shared_flashcards
    set upvotes = v_up,
        report_count = v_rep,
        status = case when status = 'active' and v_rep >= 2 then 'flagged' else status end
    where id = p_content_id;
  end if;

  return jsonb_build_object('upvotes', v_up, 'report_count', v_rep, 'toggled', not v_exists);
end;
$$;

-- 6.6 Leaderboard do Desafio Semanal
create or replace function public.get_challenge_leaderboard(p_challenge_id uuid)
returns table (
  user_id uuid,
  display_name text,
  initials text,
  correct integer,
  total integer,
  duration_sec integer,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_group_id uuid;
begin
  select group_id into v_group_id from public.group_challenges where id = p_challenge_id;
  if v_group_id is null or (not public.is_group_member(v_group_id) and not public.is_admin()) then
    raise exception 'Acesso negado ao desafio.';
  end if;

  return query
  select
    ca.user_id,
    p.display_name,
    p.initials,
    ca.correct,
    ca.total,
    ca.duration_sec,
    ca.created_at
  from public.challenge_attempts ca
  join public.profiles p on p.id = ca.user_id
  where ca.challenge_id = p_challenge_id
  order by ca.correct desc, ca.duration_sec asc, ca.created_at asc;
end;
$$;

-- 6.7 Resumo diario de consumo de IA (somente admin)
create or replace function public.get_admin_ai_usage_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_calls_today integer;
  v_users_today integer;
  v_calls_7d integer;
begin
  if not public.is_admin() then
    raise exception 'Acesso restrito a administradores.';
  end if;

  select count(*)::integer, count(distinct user_id)::integer
    into v_calls_today, v_users_today
  from public.ai_usage_logs
  where created_at >= date_trunc('day', now());

  select count(*)::integer into v_calls_7d
  from public.ai_usage_logs
  where created_at >= (now() - interval '7 days');

  return jsonb_build_object(
    'calls_today', coalesce(v_calls_today, 0),
    'users_today', coalesce(v_users_today, 0),
    'calls_7d', coalesce(v_calls_7d, 0)
  );
end;
$$;

-- 6.8 Exclusao de conta / dados pelo proprio usuario (LGPD)
create or replace function public.delete_my_account_data()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Nao autenticado.'; end if;
  delete from public.shared_content_votes where user_id = v_uid;
  delete from public.challenge_attempts where user_id = v_uid;
  delete from public.group_members where user_id = v_uid;
  delete from public.ai_conversations where user_id = v_uid;
  delete from public.ai_usage_logs where user_id = v_uid;
  delete from public.study_logs where user_id = v_uid;
  delete from public.user_state where user_id = v_uid;
  delete from public.profiles where id = v_uid;
  delete from auth.users where id = v_uid;
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY (RLS) EM TODAS AS TABELAS
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.user_state enable row level security;
alter table public.study_logs enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_usage_logs enable row level security;
alter table public.study_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.shared_questions enable row level security;
alter table public.shared_flashcards enable row level security;
alter table public.shared_content_votes enable row level security;
alter table public.group_challenges enable row level security;
alter table public.challenge_attempts enable row level security;
alter table public.announcements enable row level security;

-- profiles: leitura propria ou colegas de grupo (via select de colunas publicas no app); edicao propria
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select using (
  id = auth.uid()
  or public.is_admin()
  or exists (
    select 1 from public.group_members gm1
    join public.group_members gm2 on gm1.group_id = gm2.group_id
    where gm1.user_id = auth.uid() and gm2.user_id = profiles.id
  )
);
drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles for insert with check (id = auth.uid() and role = 'user');
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- user_state: estritamente privado do dono
drop policy if exists user_state_all_own on public.user_state;
create policy user_state_all_own on public.user_state for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- study_logs: estritamente privado do dono (ranking usa RPC SECURITY DEFINER)
drop policy if exists study_logs_all_own on public.study_logs;
create policy study_logs_all_own on public.study_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ai_conversations: estritamente privado do dono
drop policy if exists ai_conv_all_own on public.ai_conversations;
create policy ai_conv_all_own on public.ai_conversations for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ai_usage_logs: usuario so le o proprio uso; admin le tudo; escrita apenas service_role (Edge Function)
drop policy if exists ai_usage_select on public.ai_usage_logs;
create policy ai_usage_select on public.ai_usage_logs for select using (user_id = auth.uid() or public.is_admin());

-- study_groups: membros veem seus grupos; criacao/entrada via RPC
drop policy if exists groups_select_member on public.study_groups;
create policy groups_select_member on public.study_groups for select using (public.is_group_member(id) or public.is_admin());
drop policy if exists groups_update_manager on public.study_groups;
create policy groups_update_manager on public.study_groups for update using (public.is_group_manager(id));
drop policy if exists groups_delete_owner on public.study_groups;
create policy groups_delete_owner on public.study_groups for delete using (created_by = auth.uid() or public.is_admin());

-- group_members: membros veem apenas membros dos proprios grupos; usuario pode sair
drop policy if exists gm_select on public.group_members;
create policy gm_select on public.group_members for select using (public.is_group_member(group_id) or public.is_admin());
drop policy if exists gm_delete_self_or_manager on public.group_members;
create policy gm_delete_self_or_manager on public.group_members for delete using (user_id = auth.uid() or public.is_group_manager(group_id));

-- shared_questions: membros veem ativas (ou flagged/hidden se manager/admin)
drop policy if exists sq_select on public.shared_questions;
create policy sq_select on public.shared_questions for select using (
  public.is_admin()
  or (public.is_group_member(group_id) and (status = 'active' or public.is_group_manager(group_id) or author_id = auth.uid()))
);
drop policy if exists sq_insert on public.shared_questions;
create policy sq_insert on public.shared_questions for insert with check (
  public.is_group_member(group_id) and author_id = auth.uid() and status = 'active'
);
drop policy if exists sq_update_mod on public.shared_questions;
create policy sq_update_mod on public.shared_questions for update using (
  public.is_admin() or public.is_group_manager(group_id) or author_id = auth.uid()
);
drop policy if exists sq_delete_mod on public.shared_questions;
create policy sq_delete_mod on public.shared_questions for delete using (
  public.is_admin() or public.is_group_manager(group_id) or author_id = auth.uid()
);

-- shared_flashcards
drop policy if exists sf_select on public.shared_flashcards;
create policy sf_select on public.shared_flashcards for select using (
  public.is_admin()
  or (public.is_group_member(group_id) and (status = 'active' or public.is_group_manager(group_id) or author_id = auth.uid()))
);
drop policy if exists sf_insert on public.shared_flashcards;
create policy sf_insert on public.shared_flashcards for insert with check (
  public.is_group_member(group_id) and author_id = auth.uid() and status = 'active'
);
drop policy if exists sf_update_mod on public.shared_flashcards;
create policy sf_update_mod on public.shared_flashcards for update using (
  public.is_admin() or public.is_group_manager(group_id) or author_id = auth.uid()
);
drop policy if exists sf_delete_mod on public.shared_flashcards;
create policy sf_delete_mod on public.shared_flashcards for delete using (
  public.is_admin() or public.is_group_manager(group_id) or author_id = auth.uid()
);

-- shared_content_votes: leitura propria; insercao/remocao preferencialmente via RPC
drop policy if exists scv_select_own on public.shared_content_votes;
create policy scv_select_own on public.shared_content_votes for select using (user_id = auth.uid() or public.is_admin());

-- group_challenges
drop policy if exists gc_select on public.group_challenges;
create policy gc_select on public.group_challenges for select using (public.is_group_member(group_id) or public.is_admin());
drop policy if exists gc_insert on public.group_challenges;
create policy gc_insert on public.group_challenges for insert with check (public.is_group_manager(group_id) and created_by = auth.uid());
drop policy if exists gc_update on public.group_challenges;
create policy gc_update on public.group_challenges for update using (public.is_group_manager(group_id));

-- challenge_attempts: usuario ve/insere a propria tentativa; leaderboard vem via RPC
drop policy if exists ca_select_own on public.challenge_attempts;
create policy ca_select_own on public.challenge_attempts for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists ca_insert_own on public.challenge_attempts;
create policy ca_insert_own on public.challenge_attempts for insert with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.group_challenges gc
    where gc.id = challenge_id and public.is_group_member(gc.group_id) and gc.status = 'active'
  )
);

-- announcements: todos autenticados leem ativos; apenas admin cria/edita/exclui
drop policy if exists ann_select on public.announcements;
create policy ann_select on public.announcements for select using (active = true or public.is_admin());
drop policy if exists ann_insert_admin on public.announcements;
create policy ann_insert_admin on public.announcements for insert with check (public.is_admin());
drop policy if exists ann_update_admin on public.announcements;
create policy ann_update_admin on public.announcements for update using (public.is_admin());
drop policy if exists ann_delete_admin on public.announcements;
create policy ann_delete_admin on public.announcements for delete using (public.is_admin());

-- Permissoes de execucao das RPCs para usuarios autenticados
grant execute on function public.create_study_group(text, integer) to authenticated;
grant execute on function public.join_group_by_code(text) to authenticated;
grant execute on function public.get_group_weekly_ranking(uuid) to authenticated;
grant execute on function public.get_group_collective_progress(uuid) to authenticated;
grant execute on function public.vote_shared_content(text, uuid, text, text) to authenticated;
grant execute on function public.get_challenge_leaderboard(uuid) to authenticated;
grant execute on function public.get_admin_ai_usage_summary() to authenticated;
grant execute on function public.delete_my_account_data() to authenticated;
