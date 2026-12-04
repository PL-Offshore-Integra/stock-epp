import { useState } from "react";
import { guardarDeposito, guardarMinimo, borrarMinimo, crearTipoEpp } from "../lib/datos";
import { TALLES_SUGERIDOS, normalizarTalle } from "../lib/stock";

const TIPOS_DEP = { deposito: "Depósito", buque: "Buque", otro: "Otro" };

function Depositos({ depositos, recargar }) {
  const [nuevo, setNuevo] = useState({ nombre: "", tipo: "deposito" });
  const [error, setError] = useState("");
  const crear = async (e) => {
    e.preventDefault();
    if (!nuevo.nombre.trim()) return;
    try { await guardarDeposito({ nombre: nuevo.nombre.trim(), tipo: nuevo.tipo }); setNuevo({ nombre: "", tipo: nuevo.tipo }); setError(""); await recargar(); }
    catch (e2) { setError(e2.message.includes("duplicate") ? "Ya existe un depósito con ese nombre" : e2.message); }
  };
  const alternar = async (d) => { await guardarDeposito({ id: d.id, activo: !d.activo }); await recargar(); };
  return (
    <div className="panel">
      <h3>Depósitos y buques</h3>
      {error && <div className="aviso">{error}</div>}
      <form className="filtros" onSubmit={crear}>
        <div className="campo" style={{ flex: 1 }}><label htmlFor="d-nom">Nombre</label><input id="d-nom" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Ej.: Depósito Zárate, B/M …" /></div>
        <div className="campo">
          <label htmlFor="d-tipo">Tipo</label>
          <select id="d-tipo" value={nuevo.tipo} onChange={(e) => setNuevo({ ...nuevo, tipo: e.target.value })}>
            {Object.entries(TIPOS_DEP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <button className="btn primario">Agregar</button>
      </form>
      <div className="tabla-wrap">
        <table>
          <thead><tr><th>Nombre</th><th>Tipo</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            {depositos.length === 0 && <tr><td colSpan={4} className="vacio">Sin depósitos.</td></tr>}
            {depositos.map((d) => (
              <tr key={d.id}>
                <td>{d.nombre}</td><td>{TIPOS_DEP[d.tipo]}</td>
                <td>{d.activo ? <span className="etiqueta ok">Activo</span> : <span className="etiqueta gris">Inactivo</span>}</td>
                <td><button className="btn chico" onClick={() => alternar(d)}>{d.activo ? "Desactivar" : "Activar"}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Minimos({ tipos, minimos, recargar }) {
  const [m, setM] = useState({ epp_tipo_id: "", talle: "", minimo: "" });
  const [error, setError] = useState("");
  const tipo = tipos.find((t) => t.id === m.epp_tipo_id);
  const nombre = Object.fromEntries(tipos.map((t) => [t.id, t.nombre]));
  const guardar = async (e) => {
    e.preventDefault();
    const n = Number(m.minimo);
    if (!m.epp_tipo_id || !Number.isInteger(n) || n < 0) return setError("Elegí el EPP y un mínimo entero ≥ 0");
    if (tipo?.requiere_talle && !normalizarTalle(m.talle)) return setError("Este EPP requiere talle");
    try { await guardarMinimo({ epp_tipo_id: m.epp_tipo_id, talle: normalizarTalle(m.talle), minimo: n }); setM({ ...m, talle: "", minimo: "" }); setError(""); await recargar(); }
    catch (e2) { setError(e2.message); }
  };
  const ordenados = [...minimos].sort((a, b) => (nombre[a.epp_tipo_id] ?? "").localeCompare(nombre[b.epp_tipo_id] ?? "", "es") || a.talle.localeCompare(b.talle));
  return (
    <div className="panel">
      <h3>Stock mínimo</h3>
      <p className="muted chico" style={{ marginTop: -6 }}>Total entre todos los depósitos. Si ya existe para ese EPP y talle, se actualiza.</p>
      {error && <div className="aviso">{error}</div>}
      <form className="filtros" onSubmit={guardar}>
        <div className="campo">
          <label htmlFor="mi-epp">EPP</label>
          <select id="mi-epp" value={m.epp_tipo_id} onChange={(e) => setM({ ...m, epp_tipo_id: e.target.value })}>
            <option value="">Elegir…</option>
            {tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </div>
        <div className="campo" style={{ width: 90 }}>
          <label htmlFor="mi-talle">Talle</label>
          <input id="mi-talle" list="talles-min" value={m.talle} onChange={(e) => setM({ ...m, talle: e.target.value })} disabled={tipo && !tipo.requiere_talle} />
          <datalist id="talles-min">{TALLES_SUGERIDOS.map((t) => <option key={t} value={t} />)}</datalist>
        </div>
        <div className="campo" style={{ width: 90 }}><label htmlFor="mi-min">Mínimo</label><input id="mi-min" type="number" min="0" step="1" value={m.minimo} onChange={(e) => setM({ ...m, minimo: e.target.value })} /></div>
        <button className="btn primario">Guardar</button>
      </form>
      <div className="tabla-wrap">
        <table>
          <thead><tr><th>EPP</th><th>Talle</th><th className="num">Mínimo</th><th></th></tr></thead>
          <tbody>
            {ordenados.length === 0 && <tr><td colSpan={4} className="vacio">Sin mínimos cargados.</td></tr>}
            {ordenados.map((x) => (
              <tr key={x.id}>
                <td>{nombre[x.epp_tipo_id]}</td><td>{x.talle || <span className="muted">—</span>}</td><td className="num">{x.minimo}</td>
                <td><button className="btn chico peligro" onClick={async () => { await borrarMinimo(x.id); await recargar(); }}>Quitar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TiposEpp({ tipos, recargar }) {
  const [t, setT] = useState({ nombre: "", requiere_talle: false });
  const [error, setError] = useState("");
  const crear = async (e) => {
    e.preventDefault();
    if (!t.nombre.trim()) return;
    if (tipos.some((x) => x.nombre.toLowerCase() === t.nombre.trim().toLowerCase())) return setError("Ya existe ese tipo de EPP");
    try { await crearTipoEpp({ nombre: t.nombre.trim(), requiere_talle: t.requiere_talle }); setT({ nombre: "", requiere_talle: false }); setError(""); await recargar(); }
    catch (e2) { setError(e2.message); }
  };
  return (
    <div className="panel">
      <h3>Tipos de EPP</h3>
      <p className="muted chico" style={{ marginTop: -6 }}>Lista compartida con Control Documentario.</p>
      {error && <div className="aviso">{error}</div>}
      <form className="filtros" onSubmit={crear}>
        <div className="campo" style={{ flex: 1 }}><label htmlFor="t-nom">Nuevo tipo</label><input id="t-nom" value={t.nombre} onChange={(e) => setT({ ...t, nombre: e.target.value })} /></div>
        <label className="chk"><input type="checkbox" checked={t.requiere_talle} onChange={(e) => setT({ ...t, requiere_talle: e.target.checked })} /> Lleva talle</label>
        <button className="btn primario">Agregar</button>
      </form>
      <div className="tabla-wrap">
        <table>
          <thead><tr><th>EPP</th><th>Talle</th></tr></thead>
          <tbody>
            {tipos.map((x) => <tr key={x.id}><td>{x.nombre}</td><td>{x.requiere_talle ? "Sí" : <span className="muted">No</span>}</td></tr>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Configuracion({ datos, recargar }) {
  return (
    <>
      <Depositos depositos={datos.depositos} recargar={recargar} />
      <div className="dos-col">
        <Minimos tipos={datos.tipos} minimos={datos.minimos} recargar={recargar} />
        <TiposEpp tipos={datos.tipos} recargar={recargar} />
      </div>
    </>
  );
}
