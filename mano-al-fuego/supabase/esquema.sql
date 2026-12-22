-- Ejecutar una vez en Supabase: SQL Editor > New query > Run. Se puede repetir sin perder datos.
create table if not exists public.mano_partidas (
  dia        integer     not null check (dia > 0),
  jugador    uuid        not null,
  respuestas smallint[]  not null check (array_length(respuestas, 1) = 7),
  puntos     integer     not null check (puntos between -1400 and 700),
  creada     timestamptz not null default now(),
  primary key (dia, jugador)
);

-- Sin políticas: nadie entra desde el navegador, solo el servidor con su clave secreta.
alter table public.mano_partidas enable row level security;
revoke all on public.mano_partidas from public, anon, authenticated;
grant select, insert on public.mano_partidas to service_role;

-- Guarda la partida (solo cuenta la primera de cada día) y devuelve cómo le fue al resto.
-- p_claves: 1 si la afirmación es verdad, -1 si es mentira.
create or replace function public.mano_registrar(
  p_dia integer, p_jugador uuid, p_respuestas smallint[], p_puntos integer, p_claves smallint[]
) returns json language plpgsql set search_path = '' as $$
declare v_puntos integer;
begin
  insert into public.mano_partidas (dia, jugador, respuestas, puntos)
  values (p_dia, p_jugador, p_respuestas, p_puntos)
  on conflict do nothing;

  select puntos into v_puntos from public.mano_partidas where dia = p_dia and jugador = p_jugador;

  return (
    select json_build_object(
      'total', count(*),
      'superados', count(*) filter (where puntos < v_puntos),
      'juradas', (
        select json_agg(n order by i) from (
          select i, (select count(*) from public.mano_partidas q
                     where q.dia = p_dia and q.respuestas[i] = p_claves[i] * 3) as n
          from generate_series(1, 7) as i
        ) s
      )
    )
    from public.mano_partidas where dia = p_dia
  );
end $$;
revoke all on function public.mano_registrar(integer, uuid, smallint[], integer, smallint[]) from public, anon, authenticated;
grant execute on function public.mano_registrar(integer, uuid, smallint[], integer, smallint[]) to service_role;
