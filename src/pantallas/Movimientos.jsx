import { useEffect, useMemo, useState } from "react";
import { TIPOS_MOVIMIENTO, TALLES_SUGERIDOS, validarMovimiento, limpiarMovimiento, stockEn } from "../lib/stock";
import { cargarMovimientos, insertarMovimientos, borrarMovimiento } from "../lib/datos";

const hoy = () => new Date().toLocaleDateString("en-CA");
const vacio = () => ({
  tipo: "ingreso", fecha: hoy(), epp_tipo_id: "", talle: "", marca: "", cantidad: "",
  deposito_origen_id: "", deposito_destino_id: "", proveedor: "", comprobante: "",
  costo_unitario: "", empleado_id: "", observaciones: "",
});
const fmtFecha = (f) => f ? f.split("-").reverse().join("/") : "";

function FormMovimiento({ datos, alGuardar }) {
  const { tipos, depositos, empleados, stock } = datos;
  const [m, setM] = useState(vacio);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const set = (k) => (e) => setM((p) => ({ ...p, [k]: e.target.value }));
  const tipoEpp = tipos.find((t) => t.id === m.epp_tipo_id);
  const activos = depositos.filter((d) => d.activo);
  const usaOrigen = m.tipo === "egreso" || m.tipo === "transferencia";
  const usaDestino = m.tipo !== "egreso";
  const disponible = usaOrigen && m.deposito_origen_id && m.epp_tipo_id
    ? stockEn(stock, m.deposito_origen_id, m.epp_tipo_id, m.talle) : null;

  const guardar = async (e) => {
    e.preventDefault();
    const err = validarMovimiento(m, tipoEpp);
    if (err) return setError(err);
    if (disponible != null && Number(m.cantidad) > disponible &&
        !window.confirm(`En ese depósito hay ${disponible} unidad(es) y vas a sacar ${m.cantidad}. El stock quedará negativo. ¿Seguir?`)) return;
    setGuardando(true); setError("");
    try {
      await insertarMovimientos([limpiarMovimiento(m)]);
      setM((p) => ({ ...vacio(), tipo: p.tipo, fecha: p.fecha, deposito_origen_id: p.deposito_origen_id, deposito_destino_id: p.deposito_destino_id, proveedor: p.proveedor }));
      await alGuardar();
    } catch (e2) { setError(e2.message); }
    setGuardando(false);
  };

  if (activos.length === 0) return <div className="aviso info">Primero creá un depósito o buque en <b>Configuración</b>.</div>;

  return (
    <form className="panel" onSubmit={guardar}>
      <h3>Nuevo movimiento</h3>
      <div className="segmentado" style={{ marginBottom: 6 }}>
        {Object.entries(TIPOS_MOVIMIENTO).map(([k, v]) => (
          <button type="button" key={k} className={m.tipo === k ? "activa" : ""} onClick={() => setM((p) => ({ ...p, tipo: k }))}>{v.etiqueta}</button>
        ))}
      </div>
      <p className="muted chico" style={{ margin: "0 0 12px" }}>{TIPOS_MOVIMIENTO[m.tipo].ayuda}</p>
      {error && <div className="aviso">{error}</div>}
      <div className="grilla-form">
        <div className="campo"><label htmlFor="m-fecha">Fecha</label><input id="m-fecha" type="date" value={m.fecha} onChange={set("fecha")} /></div>
        <div className="campo">
          <label htmlFor="m-epp">EPP</label>
          <select id="m-epp" value={m.epp_tipo_id} onChange={set("epp_tipo_id")}>
            <option value="">Elegir…</option>
            {tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="m-talle">Talle{tipoEpp && !tipoEpp.requiere_talle ? " (no aplica)" : ""}</label>
          <input id="m-talle" list="talles" value={m.talle} onChange={set("talle")} disabled={tipoEpp && !tipoEpp.requiere_talle} />
          <datalist id="talles">{TALLES_SUGERIDOS.map((t) => <option key={t} value={t} />)}</datalist>
        </div>
        <div className="campo">
          <label htmlFor="m-cant">Cantidad{m.tipo === "ajuste" ? " (+ / −)" : ""}</label>
          <input id="m-cant" type="number" step="1" min={m.tipo === "ajuste" ? undefined : 1} value={m.cantidad} onChange={set("cantidad")} />
        </div>
        {usaOrigen && (
          <div className="campo">
            <label htmlFor="m-origen">Desde</label>
            <select id="m-origen" value={m.deposito_origen_id} onChange={set("deposito_origen_id")}>
              <option value="">Elegir…</option>
              {activos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
            </select>
            {disponible != null && <span className={`chico ${disponible <= 0 ? "neg" : "muted"}`}>Disponible: {disponible}</span>}
          </div>
        )}
        {usaDestino && (
          <div className="campo">
            <label htmlFor="m-destino">{m.tipo === "transferencia" ? "Hacia" : "Depósito"}</label>
            <select id="m-destino" value={m.deposito_destino_id} onChange={set("deposito_destino_id")}>
              <option value="">Elegir…</option>
              {activos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
            </select>
          </div>
        )}
        {m.tipo === "ingreso" && <>
          <div className="campo"><label htmlFor="m-prov">Proveedor</label><input id="m-prov" value={m.proveedor} onChange={set("proveedor")} /></div>
          <div className="campo"><label htmlFor="m-costo">Costo unitario</label><input id="m-costo" type="number" step="0.01" min="0" value={m.costo_unitario} onChange={set("costo_unitario")} /></div>
        </>}
        {m.tipo === "egreso" && (
          <div className="campo">
            <label htmlFor="m-emp">Entregado a (opcional)</label>
            <select id="m-emp" value={m.empleado_id} onChange={set("empleado_id")}>
              <option value="">—</option>
              {empleados.filter((x) => x.activo !== false).map((x) => <option key={x.id} value={x.id}>{x.apellido_nombre}</option>)}
            </select>
          </div>
        )}
        <div className="campo"><label htmlFor="m-marca">Marca</label><input id="m-marca" value={m.marca} onChange={set("marca")} /></div>
        <div className="campo"><label htmlFor="m-comp">Comprobante / remito</label><input id="m-comp" value={m.comprobante} onChange={set("comprobante")} /></div>
        <div className="campo ancho"><label htmlFor="m-obs">Observaciones</label><input id="m-obs" value={m.observaciones} onChange={set("observaciones")} /></div>
      </div>
      <div style={{ marginTop: 14 }}>
        <button className="btn primario" disabled={guardando}>{guardando ? "Guardando…" : "Registrar movimiento"}</button>
      </div>
    </form>
  );
}

export default function Movimientos({ datos, recargar }) {
  const { tipos, depositos, empleados } = datos;
  const [movs, setMovs] = useState(null);
  const [error, setError] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");
  const [filtroDep, setFiltroDep] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");

  const traer = async () => {
    try { setMovs(await cargarMovimientos({ desde, hasta })); } catch (e) { setError(e.message); }
  };
  useEffect(() => { traer(); }, [desde, hasta]); // eslint-disable-line react-hooks/exhaustive-deps

  const nombre = useMemo(() => {
    const t = Object.fromEntries(tipos.map((x) => [x.id, x.nombre]));
    const d = Object.fromEntries(depositos.map((x) => [x.id, x.nombre]));
    const e = Object.fromEntries(empleados.map((x) => [x.id, x.apellido_nombre]));
    return { t, d, e };
  }, [tipos, depositos, empleados]);

  const filas = (movs ?? []).filter((m) =>
    (!filtroTipo || m.tipo === filtroTipo) &&
    (!filtroDep || m.deposito_origen_id === filtroDep || m.deposito_destino_id === filtroDep));

  const alGuardar = async () => { await Promise.all([traer(), recargar()]); };
  const borrar = async (m) => {
    if (!window.confirm(`¿Borrar el movimiento de ${m.cantidad} × ${nombre.t[m.epp_tipo_id]}${m.talle ? " " + m.talle : ""}? El stock se recalcula.`)) return;
    try { await borrarMovimiento(m.id); await alGuardar(); } catch (e) { setError(e.message); }
  };

  return (
    <>
      <FormMovimiento datos={datos} alGuardar={alGuardar} />
      <div className="panel">
        <h3>Historial</h3>
        {error && <div className="aviso">{error}</div>}
        <div className="filtros">
          <div className="campo">
            <label htmlFor="h-tipo">Tipo</label>
            <select id="h-tipo" value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)}>
              <option value="">Todos</option>
              {Object.entries(TIPOS_MOVIMIENTO).map(([k, v]) => <option key={k} value={k}>{v.etiqueta}</option>)}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="h-dep">Depósito</label>
            <select id="h-dep" value={filtroDep} onChange={(e) => setFiltroDep(e.target.value)}>
              <option value="">Todos</option>
              {depositos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
            </select>
          </div>
          <div className="campo"><label htmlFor="h-desde">Desde</label><input id="h-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
          <div className="campo"><label htmlFor="h-hasta">Hasta</label><input id="h-hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></div>
        </div>
        <div className="tabla-wrap">
          <table>
            <thead>
              <tr><th>Fecha</th><th>Tipo</th><th>EPP</th><th>Talle</th><th className="num">Cant.</th><th>Desde</th><th>Hacia</th><th>Detalle</th><th>Cargó</th><th></th></tr>
            </thead>
            <tbody>
              {movs === null && <tr><td colSpan={10} className="vacio">Cargando…</td></tr>}
              {movs && filas.length === 0 && <tr><td colSpan={10} className="vacio">Sin movimientos.</td></tr>}
              {filas.map((m) => (
                <tr key={m.id}>
                  <td>{fmtFecha(m.fecha)}</td>
                  <td><span className={`etiqueta ${m.tipo === "ingreso" ? "ok" : m.tipo === "egreso" ? "sin" : "gris"}`}>{TIPOS_MOVIMIENTO[m.tipo]?.etiqueta}</span></td>
                  <td>{nombre.t[m.epp_tipo_id]}</td>
                  <td>{m.talle || <span className="muted">—</span>}</td>
                  <td className={`num ${m.cantidad < 0 ? "neg" : ""}`}>{m.cantidad}</td>
                  <td>{nombre.d[m.deposito_origen_id] ?? <span className="muted">—</span>}</td>
                  <td>{nombre.d[m.deposito_destino_id] ?? <span className="muted">—</span>}</td>
                  <td className="chico">
                    {[m.empleado_id && nombre.e[m.empleado_id], m.proveedor, m.marca, m.comprobante && `Comp. ${m.comprobante}`,
                      m.entrega_item_id && "Entrega Control Doc.", m.observaciones].filter(Boolean).join(" · ")}
                  </td>
                  <td className="chico muted">{m.creado_por}</td>
                  <td><button className="btn chico peligro" onClick={() => borrar(m)}>Borrar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
