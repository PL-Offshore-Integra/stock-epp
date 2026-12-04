import { useMemo, useState } from "react";
import { insertarMovimientos } from "../lib/datos";
import { limpiarMovimiento, normalizarTalle, stockEn } from "../lib/stock";

const fmtFecha = (f) => f ? f.split("-").reverse().join("/") : "";

export default function Entregas({ datos, pendientes, recargar }) {
  const { tipos, depositos, empleados } = datos;
  const activos = depositos.filter((d) => d.activo);
  const [deposito, setDeposito] = useState("");
  const [marcados, setMarcados] = useState(() => new Set());
  const [msg, setMsg] = useState(null);
  const [trabajando, setTrabajando] = useState(false);

  const nombre = useMemo(() => ({
    t: Object.fromEntries(tipos.map((x) => [x.id, x.nombre])),
    e: Object.fromEntries(empleados.map((x) => [x.id, x.apellido_nombre])),
  }), [tipos, empleados]);

  const todos = pendientes.length > 0 && marcados.size === pendientes.length;
  const alternar = (id) => setMarcados((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const alternarTodos = () => setMarcados(todos ? new Set() : new Set(pendientes.map((p) => p.id)));

  const descontar = async () => {
    if (!deposito) return setMsg({ tipo: "", texto: "Elegí de qué depósito sale el EPP." });
    const items = pendientes.filter((p) => marcados.has(p.id));
    // Avisar si algún ítem deja el depósito en negativo (sumando los seleccionados del mismo EPP/talle)
    const pedido = new Map();
    for (const i of items) {
      const k = `${i.epp_tipo_id}|${normalizarTalle(i.talle)}`;
      pedido.set(k, (pedido.get(k) ?? 0) + (i.cantidad || 1));
    }
    const faltan = [...pedido].filter(([k, cant]) => {
      const [tipoId, talle] = k.split("|");
      return cant > stockEn(datos.stock, deposito, tipoId, talle);
    }).map(([k]) => { const [tipoId, talle] = k.split("|"); return `${nombre.t[tipoId]}${talle ? " " + talle : ""}`; });
    if (faltan.length && !window.confirm(`No alcanza el stock en ese depósito para: ${faltan.join(", ")}. Va a quedar negativo. ¿Seguir?`)) return;
    setTrabajando(true); setMsg(null);
    try {
      await insertarMovimientos(items.map((i) => limpiarMovimiento({
        tipo: "egreso",
        fecha: i.fecha_entrega ?? i.entrega?.fecha_entrega,
        epp_tipo_id: i.epp_tipo_id,
        talle: normalizarTalle(i.talle),
        marca: i.marca ?? "",
        cantidad: i.cantidad || 1,
        deposito_origen_id: deposito,
        empleado_id: i.entrega?.empleado_id ?? "",
        entrega_item_id: i.id,
        observaciones: "Entrega registrada en Control Documentario",
      })));
      setMarcados(new Set());
      setMsg({ tipo: "exito", texto: `Se descontaron ${items.length} ítem(s) del stock.` });
      await recargar();
    } catch (e) { setMsg({ tipo: "", texto: e.message }); }
    setTrabajando(false);
  };

  return (
    <>
      <div className="aviso info">
        Las entregas al personal se registran en <b>Control Documentario</b>. Acá aparecen las que todavía no
        descontaron stock: elegí el depósito del que salieron, marcá los ítems y descontalos.
      </div>
      {msg && <div className={`aviso ${msg.tipo}`}>{msg.texto}</div>}
      <div className="filtros">
        <div className="campo">
          <label htmlFor="e-dep">Sale de</label>
          <select id="e-dep" value={deposito} onChange={(e) => setDeposito(e.target.value)}>
            <option value="">Elegir depósito…</option>
            {activos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        </div>
        <button className="btn primario" disabled={marcados.size === 0 || trabajando} onClick={descontar}>
          {trabajando ? "Descontando…" : `Descontar ${marcados.size || ""} seleccionado(s)`}
        </button>
      </div>
      <div className="tabla-wrap">
        <table>
          <thead>
            <tr>
              <th><input type="checkbox" aria-label="Marcar todos" checked={todos} onChange={alternarTodos} disabled={!pendientes.length} /></th>
              <th>Fecha</th><th>Empleado</th><th>EPP</th><th>Talle</th><th>Marca</th><th className="num">Cant.</th><th>Firmado</th>
            </tr>
          </thead>
          <tbody>
            {pendientes.length === 0 && <tr><td colSpan={8} className="vacio">No hay entregas pendientes de descontar.</td></tr>}
            {pendientes.map((p) => (
              <tr key={p.id} onClick={() => alternar(p.id)} style={{ cursor: "pointer" }}>
                <td><input type="checkbox" checked={marcados.has(p.id)} onChange={() => alternar(p.id)} onClick={(e) => e.stopPropagation()} /></td>
                <td>{fmtFecha(p.fecha_entrega ?? p.entrega?.fecha_entrega)}</td>
                <td>{nombre.e[p.entrega?.empleado_id] ?? <span className="muted">—</span>}</td>
                <td>{nombre.t[p.epp_tipo_id]}</td>
                <td>{p.talle || <span className="muted">—</span>}</td>
                <td>{p.marca || <span className="muted">—</span>}</td>
                <td className="num">{p.cantidad || 1}</td>
                <td>{p.entrega?.firmado ? <span className="etiqueta ok">Sí</span> : <span className="etiqueta gris">No</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
