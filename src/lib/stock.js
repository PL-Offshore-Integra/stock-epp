// Lógica pura de Stock EPP (sin Supabase), testeable con `npm test`.

export const TIPOS_MOVIMIENTO = {
  ingreso:       { etiqueta: "Ingreso",       ayuda: "Compra o recepción en un depósito" },
  egreso:        { etiqueta: "Egreso",        ayuda: "Entrega a personal, baja o consumo" },
  transferencia: { etiqueta: "Transferencia", ayuda: "De un depósito/buque a otro" },
  ajuste:        { etiqueta: "Ajuste",        ayuda: "Corrección por inventario (+ o −)" },
};

export const TALLES_SUGERIDOS = ["XS", "S", "M", "L", "XL", "XXL", "XXXL",
  "36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "7", "8", "9", "10", "11"];

export const normalizarTalle = (t) => (t ?? "").toString().trim().toUpperCase();

const claveItem = (tipoId, talle) => `${tipoId}|${normalizarTalle(talle)}`;

/** Devuelve un texto de error o null si el movimiento es válido (espeja el CHECK de la base). */
export function validarMovimiento(m, tipoEpp) {
  if (!TIPOS_MOVIMIENTO[m.tipo]) return "Elegí el tipo de movimiento";
  if (!m.epp_tipo_id) return "Elegí el EPP";
  if (tipoEpp?.requiere_talle && !normalizarTalle(m.talle)) return "Este EPP requiere talle";
  const cant = Number(m.cantidad);
  if (!Number.isInteger(cant) || cant === 0) return "La cantidad tiene que ser un entero distinto de 0";
  if (m.tipo !== "ajuste" && cant < 0) return "La cantidad tiene que ser positiva";
  if (!m.fecha) return "Falta la fecha";
  switch (m.tipo) {
    case "ingreso":
    case "ajuste":
      if (!m.deposito_destino_id) return "Elegí el depósito";
      break;
    case "egreso":
      if (!m.deposito_origen_id) return "Elegí el depósito de origen";
      break;
    case "transferencia":
      if (!m.deposito_origen_id || !m.deposito_destino_id) return "Elegí origen y destino";
      if (m.deposito_origen_id === m.deposito_destino_id) return "Origen y destino no pueden ser el mismo";
      break;
  }
  return null;
}

/** Deja solo las columnas que corresponden al tipo de movimiento, listo para insertar. */
export function limpiarMovimiento(m) {
  const usaOrigen = m.tipo === "egreso" || m.tipo === "transferencia";
  const usaDestino = m.tipo !== "egreso";
  const nulo = (v) => (v === "" || v === undefined ? null : v);
  return {
    fecha: m.fecha,
    tipo: m.tipo,
    epp_tipo_id: m.epp_tipo_id,
    talle: normalizarTalle(m.talle),
    marca: nulo(m.marca?.trim()),
    cantidad: Number(m.cantidad),
    deposito_origen_id: usaOrigen ? m.deposito_origen_id : null,
    deposito_destino_id: usaDestino ? m.deposito_destino_id : null,
    proveedor: m.tipo === "ingreso" ? nulo(m.proveedor?.trim()) : null,
    comprobante: nulo(m.comprobante?.trim()),
    costo_unitario: m.tipo === "ingreso" && m.costo_unitario !== "" && m.costo_unitario != null
      ? Number(m.costo_unitario) : null,
    empleado_id: m.tipo === "egreso" ? nulo(m.empleado_id) : null,
    entrega_item_id: nulo(m.entrega_item_id),
    observaciones: nulo(m.observaciones?.trim()),
  };
}

/** Stock disponible de un ítem en un depósito, a partir de las filas de la vista epp_stock. */
export function stockEn(stock, depositoId, tipoId, talle) {
  const k = claveItem(tipoId, talle);
  return stock
    .filter((s) => s.deposito_id === depositoId && claveItem(s.epp_tipo_id, s.talle) === k)
    .reduce((a, s) => a + s.cantidad, 0);
}

/**
 * Arma la tabla de stock: una fila por EPP + talle con cantidad por depósito, total,
 * mínimo y estado. Incluye ítems con mínimo cargado aunque no tengan movimientos.
 */
export function armarTablaStock({ stock, tipos, minimos }) {
  const filas = new Map();
  const fila = (tipoId, talle) => {
    const k = claveItem(tipoId, talle);
    if (!filas.has(k)) {
      const tipo = tipos.find((t) => t.id === tipoId);
      filas.set(k, { clave: k, epp_tipo_id: tipoId, nombre: tipo?.nombre ?? "(EPP borrado)",
        talle: normalizarTalle(talle), porDeposito: {}, total: 0, minimo: null });
    }
    return filas.get(k);
  };
  for (const s of stock) {
    const f = fila(s.epp_tipo_id, s.talle);
    f.porDeposito[s.deposito_id] = (f.porDeposito[s.deposito_id] ?? 0) + s.cantidad;
    f.total += s.cantidad;
  }
  for (const m of minimos) fila(m.epp_tipo_id, m.talle).minimo = m.minimo;
  for (const f of filas.values()) {
    f.estado = f.total <= 0 ? "sin" : f.minimo != null && f.total < f.minimo ? "bajo" : "ok";
    f.faltante = f.minimo != null ? Math.max(0, f.minimo - f.total) : 0;
  }
  return [...filas.values()].sort((a, b) =>
    a.nombre.localeCompare(b.nombre, "es") || ordenTalle(a.talle) - ordenTalle(b.talle) || a.talle.localeCompare(b.talle));
}

const ORDEN_LETRAS = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
function ordenTalle(t) {
  const i = ORDEN_LETRAS.indexOf(t);
  if (i >= 0) return i;
  const n = Number(t);
  return Number.isFinite(n) && t !== "" ? 100 + n : 1000;
}

/** Efecto de un movimiento sobre un depósito dado (para listar con signo). */
export function signoPara(mov, depositoId) {
  if (mov.deposito_destino_id === depositoId) return mov.cantidad;
  if (mov.deposito_origen_id === depositoId) return -mov.cantidad;
  return 0;
}
