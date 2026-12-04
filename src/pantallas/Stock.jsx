import { useMemo, useState } from "react";
import { armarTablaStock } from "../lib/stock";

const ESTADOS = { ok: "OK", bajo: "Bajo mínimo", sin: "Sin stock" };

export default function Stock({ datos }) {
  const { tipos, depositos, minimos, stock } = datos;
  const [filtroTipo, setFiltroTipo] = useState("");
  const [soloAlertas, setSoloAlertas] = useState(false);
  const [texto, setTexto] = useState("");

  const tabla = useMemo(() => armarTablaStock({ stock, tipos, minimos }), [stock, tipos, minimos]);
  // Columnas: depósitos activos + los inactivos que todavía tienen stock
  const columnas = depositos.filter((d) => d.activo || stock.some((s) => s.deposito_id === d.id && s.cantidad !== 0));

  const filas = tabla.filter((f) =>
    (!filtroTipo || f.epp_tipo_id === filtroTipo) &&
    (!soloAlertas || f.estado !== "ok") &&
    (!texto || `${f.nombre} ${f.talle}`.toLowerCase().includes(texto.toLowerCase())));

  const totalUnidades = tabla.reduce((a, f) => a + f.total, 0);
  const bajos = tabla.filter((f) => f.estado === "bajo").length;
  const sinStock = tabla.filter((f) => f.estado === "sin" && f.minimo != null).length;

  if (depositos.length === 0) {
    return <div className="aviso info">Todavía no hay depósitos cargados. Creá al menos uno en <b>Configuración</b> y después registrá los ingresos en <b>Movimientos</b>.</div>;
  }

  return (
    <>
      <div className="kpis">
        <div className="kpi"><div className="ceja">Unidades en stock</div><div className="valor">{totalUnidades}</div></div>
        <div className="kpi"><div className="ceja">Ítems (EPP + talle)</div><div className="valor">{tabla.length}</div></div>
        <div className={`kpi ${bajos ? "aviso" : ""}`}><div className="ceja">Bajo mínimo</div><div className="valor">{bajos}</div></div>
        <div className={`kpi ${sinStock ? "alerta" : ""}`}><div className="ceja">Sin stock (con mínimo)</div><div className="valor">{sinStock}</div></div>
      </div>

      <div className="filtros">
        <div className="campo">
          <label htmlFor="f-tipo">EPP</label>
          <select id="f-tipo" value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)}>
            <option value="">Todos</option>
            {tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="f-texto">Buscar</label>
          <input id="f-texto" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nombre o talle" />
        </div>
        <label className="chk"><input type="checkbox" checked={soloAlertas} onChange={(e) => setSoloAlertas(e.target.checked)} /> Solo bajo mínimo / sin stock</label>
      </div>

      <div className="tabla-wrap">
        <table>
          <thead>
            <tr>
              <th>EPP</th><th>Talle</th>
              {columnas.map((d) => <th key={d.id} className="num">{d.nombre}</th>)}
              <th className="num">Total</th><th className="num">Mínimo</th><th className="num">A reponer</th><th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {filas.length === 0 && (
              <tr><td colSpan={columnas.length + 6} className="vacio">
                {tabla.length === 0 ? "Sin movimientos todavía. Cargá un ingreso en Movimientos." : "Nada coincide con los filtros."}
              </td></tr>
            )}
            {filas.map((f) => (
              <tr key={f.clave}>
                <td>{f.nombre}</td>
                <td>{f.talle || <span className="muted">—</span>}</td>
                {columnas.map((d) => {
                  const c = f.porDeposito[d.id] ?? 0;
                  return <td key={d.id} className={`num ${c === 0 ? "cero" : c < 0 ? "neg" : ""}`}>{c}</td>;
                })}
                <td className="num"><b>{f.total}</b></td>
                <td className="num">{f.minimo ?? <span className="muted">—</span>}</td>
                <td className="num">{f.faltante || <span className="muted">—</span>}</td>
                <td><span className={`etiqueta ${f.estado}`}>{ESTADOS[f.estado]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
