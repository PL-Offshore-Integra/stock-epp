import { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import { cargarTodo, cargarEntregasPendientes } from "./lib/datos";
import Stock from "./pantallas/Stock";
import Movimientos from "./pantallas/Movimientos";
import Entregas from "./pantallas/Entregas";
import Configuracion from "./pantallas/Configuracion";

const SECCIONES = {
  stock:       { titulo: "Stock actual",         sub: "Existencias por EPP, talle y depósito, con alerta de reposición contra el stock mínimo." },
  movimientos: { titulo: "Movimientos",          sub: "Ingresos, egresos, transferencias entre depósitos/buques y ajustes de inventario." },
  entregas:    { titulo: "Entregas a descontar", sub: "Entregas registradas en Control Documentario que todavía no descontaron stock." },
  config:      { titulo: "Configuración",        sub: "Depósitos y buques, stock mínimo por EPP y talle, y tipos de EPP." },
};

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const entrar = async (e) => {
    e.preventDefault();
    setCargando(true); setError("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { setError("Usuario o contraseña incorrectos"); setCargando(false); }
  };
  return (
    <div className="login">
      <div className="login-izq">
        <img className="integra" src="/integra-logo-white-noclaim.svg" alt="INTEGRA" />
        <div className="login-empresa"><img src="/PL.png" alt="" />PL Offshore | Stock EPP</div>
        <div className="login-linea" />
        <div className="login-sub">We Find the Way, or We Make One.</div>
      </div>
      <div className="login-der">
        <form className="login-card" onSubmit={entrar}>
          <div className="ceja">PL Offshore | Stock EPP</div>
          <h1>Acceso al portal</h1>
          <p className="muted" style={{ marginTop: 0, marginBottom: 24 }}>Solo personal autorizado</p>
          {error && <div className="aviso">{error}</div>}
          <div className="campo" style={{ marginBottom: 14 }}>
            <label htmlFor="email">Email</label>
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus autoComplete="username" />
          </div>
          <div className="campo">
            <label htmlFor="pass">Contraseña</label>
            <input id="pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </div>
          <button className="btn primario" style={{ width: "100%", height: 44, marginTop: 24 }} disabled={cargando || !email || !password}>
            {cargando ? "Ingresando…" : "Ingresar →"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function App() {
  const [sesion, setSesion] = useState(undefined);
  const [seccion, setSeccion] = useState("stock");
  const [datos, setDatos] = useState(null);
  const [pendientes, setPendientes] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSesion(data.session ?? null));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSesion(s ?? null));
    return () => subscription.unsubscribe();
  }, []);

  const recargar = useCallback(async () => {
    try {
      setError("");
      const [d, p] = await Promise.all([cargarTodo(), cargarEntregasPendientes()]);
      setDatos(d); setPendientes(p);
    } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => { if (sesion) recargar(); }, [sesion, recargar]);

  if (sesion === undefined) return <div className="vacio">Cargando…</div>;
  if (!sesion) return <Login />;

  const s = SECCIONES[seccion];
  const props = { datos, recargar, pendientes };
  return (
    <>
      <header className="barra">
        <div className="marca"><img src="/PL.png" alt="" />Stock EPP</div>
        <nav>
          {Object.entries(SECCIONES).map(([k, v]) => (
            <button key={k} className={k === seccion ? "activa" : ""} onClick={() => setSeccion(k)}>
              {v.titulo}
              {k === "entregas" && pendientes.length > 0 && <span className="badge">{pendientes.length}</span>}
            </button>
          ))}
        </nav>
        <div className="usuario">
          <span>{sesion.user.email}</span>
          <button onClick={() => supabase.auth.signOut()}>Salir</button>
        </div>
      </header>
      <main className="contenido">
        <div className="encabezado">
          <div className="ceja">PL Offshore · EPP</div>
          <h2>{s.titulo}</h2>
          <p>{s.sub}</p>
        </div>
        {error && <div className="aviso">No se pudieron cargar los datos: {error}</div>}
        {!datos ? <div className="vacio">Cargando…</div> : (
          <>
            {seccion === "stock" && <Stock {...props} />}
            {seccion === "movimientos" && <Movimientos {...props} />}
            {seccion === "entregas" && <Entregas {...props} />}
            {seccion === "config" && <Configuracion {...props} />}
          </>
        )}
      </main>
    </>
  );
}
