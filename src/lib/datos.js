import { supabase } from "./supabase";

const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

export async function cargarTodo() {
  const [tipos, depositos, minimos, stock, empleados] = await Promise.all([
    supabase.from("epp_tipos").select("*").order("nombre").then(ok),
    supabase.from("epp_depositos").select("*").order("nombre").then(ok),
    supabase.from("epp_stock_minimos").select("*").then(ok),
    supabase.from("epp_stock").select("*").then(ok),
    supabase.from("empleados").select("id, apellido_nombre, activo").order("apellido_nombre").then(ok),
  ]);
  return { tipos, depositos, minimos, stock, empleados };
}

export const cargarMovimientos = ({ desde, hasta } = {}) => {
  let q = supabase.from("epp_movimientos").select("*").order("fecha", { ascending: false })
    .order("created_at", { ascending: false }).limit(1000);
  if (desde) q = q.gte("fecha", desde);
  if (hasta) q = q.lte("fecha", hasta);
  return q.then(ok);
};

export const insertarMovimientos = (filas) => supabase.from("epp_movimientos").insert(filas).then(ok);
export const borrarMovimiento = (id) => supabase.from("epp_movimientos").delete().eq("id", id).then(ok);

/** Ítems entregados (control-documentario-epp) que todavía no descontaron stock. */
export async function cargarEntregasPendientes() {
  const [items, usados] = await Promise.all([
    supabase.from("epp_entrega_items")
      .select("*, entrega:epp_entregas(id, fecha_entrega, empleado_id, firmado)")
      .order("fecha_entrega", { ascending: false }).then(ok),
    supabase.from("epp_movimientos").select("entrega_item_id").not("entrega_item_id", "is", null).then(ok),
  ]);
  const yaDescontados = new Set(usados.map((u) => u.entrega_item_id));
  return items.filter((i) => !yaDescontados.has(i.id));
}

export const guardarDeposito = (d) =>
  (d.id ? supabase.from("epp_depositos").update(d).eq("id", d.id) : supabase.from("epp_depositos").insert(d)).then(ok);

export const guardarMinimo = (m) =>
  supabase.from("epp_stock_minimos").upsert(m, { onConflict: "epp_tipo_id,talle" }).then(ok);
export const borrarMinimo = (id) => supabase.from("epp_stock_minimos").delete().eq("id", id).then(ok);

export const crearTipoEpp = (t) => supabase.from("epp_tipos").insert(t).then(ok);
