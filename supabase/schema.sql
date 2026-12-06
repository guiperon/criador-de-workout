-- Banco do Passada no Supabase.
-- Cole tudo no SQL Editor do projeto (menu SQL Editor → New query) e clique em Run.
-- Pode rodar de novo sem problema: não apaga nada que já exista.

-- Uma linha por usuário, com os mesmos dados que o app guarda no aparelho (chave passada.v1).
create table if not exists public.passada_dados (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  dados jsonb not null,
  -- aumenta a cada gravação; o app só sobrescreve se a versão ainda for a que ele conhece
  versao bigint not null default 1 check (versao > 0),
  atualizado_em timestamptz not null default now(),
  -- limite de tamanho (cerca de 2 MB), para ninguém usar o banco como depósito
  constraint passada_dados_tamanho check (pg_column_size(dados) < 2000000)
);

-- Atualiza a data da última gravação automaticamente.
create or replace function public.passada_dados_atualizado()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists passada_dados_atualizado on public.passada_dados;
create trigger passada_dados_atualizado before update on public.passada_dados
  for each row execute function public.passada_dados_atualizado();

-- Regras de acesso: cada pessoa logada só lê e grava a própria linha.
-- Visitantes sem login não têm acesso nenhum.
alter table public.passada_dados enable row level security;

revoke all on public.passada_dados from anon, authenticated;
grant select, insert, update on public.passada_dados to authenticated;

drop policy if exists "ler os próprios dados" on public.passada_dados;
create policy "ler os próprios dados" on public.passada_dados
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "criar os próprios dados" on public.passada_dados;
create policy "criar os próprios dados" on public.passada_dados
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "alterar os próprios dados" on public.passada_dados;
create policy "alterar os próprios dados" on public.passada_dados
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
