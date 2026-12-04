-- Stock EPP (PL Offshore). Reutiliza epp_tipos / epp_entrega_items de control-documentario-epp.

create table if not exists public.epp_depositos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  tipo text not null default 'deposito' check (tipo in ('deposito','buque','otro')),
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.epp_movimientos (
  id uuid primary key default gen_random_uuid(),
  fecha date not null default current_date,
  tipo text not null check (tipo in ('ingreso','egreso','transferencia','ajuste')),
  epp_tipo_id uuid not null references public.epp_tipos(id),
  talle text not null default '',
  marca text,
  -- ingreso/egreso/transferencia: cantidad > 0. ajuste: puede ser negativa.
  cantidad integer not null check (cantidad <> 0),
  deposito_origen_id uuid references public.epp_depositos(id),
  deposito_destino_id uuid references public.epp_depositos(id),
  proveedor text,
  comprobante text,
  costo_unitario numeric(14,2),
  empleado_id uuid references public.empleados(id),
  entrega_item_id uuid unique references public.epp_entrega_items(id) on delete set null,
  observaciones text,
  creado_por text default (auth.jwt() ->> 'email'),
  created_at timestamptz not null default now(),
  constraint epp_mov_depositos_ok check (
    (tipo = 'ingreso'       and deposito_destino_id is not null and deposito_origen_id is null and cantidad > 0) or
    (tipo = 'egreso'        and deposito_origen_id  is not null and deposito_destino_id is null and cantidad > 0) or
    (tipo = 'transferencia' and deposito_origen_id  is not null and deposito_destino_id is not null
                            and deposito_origen_id <> deposito_destino_id and cantidad > 0) or
    (tipo = 'ajuste'        and deposito_destino_id is not null and deposito_origen_id is null)
  )
);
create index if not exists epp_movimientos_tipo_idx on public.epp_movimientos (epp_tipo_id, talle);
create index if not exists epp_movimientos_fecha_idx on public.epp_movimientos (fecha desc);

create table if not exists public.epp_stock_minimos (
  id uuid primary key default gen_random_uuid(),
  epp_tipo_id uuid not null references public.epp_tipos(id) on delete cascade,
  talle text not null default '',
  minimo integer not null check (minimo >= 0),
  unique (epp_tipo_id, talle)
);

-- Stock actual por depósito / tipo / talle
create or replace view public.epp_stock with (security_invoker = true) as
select deposito_id, epp_tipo_id, talle, sum(delta)::int as cantidad
from (
  select deposito_destino_id as deposito_id, epp_tipo_id, talle, cantidad as delta
    from public.epp_movimientos where deposito_destino_id is not null
  union all
  select deposito_origen_id, epp_tipo_id, talle, -cantidad
    from public.epp_movimientos where deposito_origen_id is not null
) m
group by deposito_id, epp_tipo_id, talle;

alter table public.epp_depositos enable row level security;
alter table public.epp_movimientos enable row level security;
alter table public.epp_stock_minimos enable row level security;
drop policy if exists auth_all on public.epp_depositos;
drop policy if exists auth_all on public.epp_movimientos;
drop policy if exists auth_all on public.epp_stock_minimos;
create policy auth_all on public.epp_depositos for all to authenticated using (true) with check (true);
create policy auth_all on public.epp_movimientos for all to authenticated using (true) with check (true);
create policy auth_all on public.epp_stock_minimos for all to authenticated using (true) with check (true);
grant select on public.epp_stock to authenticated;
