import { test } from "node:test";
import assert from "node:assert/strict";
import { validarMovimiento, limpiarMovimiento, armarTablaStock, stockEn } from "../src/lib/stock.js";

const base = { tipo: "ingreso", epp_tipo_id: "t1", talle: "m", cantidad: "5", fecha: "2026-12-04", deposito_destino_id: "d1" };

test("valida ingreso correcto y errores típicos", () => {
  assert.equal(validarMovimiento(base, { requiere_talle: true }), null);
  assert.match(validarMovimiento({ ...base, talle: "" }, { requiere_talle: true }), /talle/);
  assert.match(validarMovimiento({ ...base, cantidad: "-2" }), /positiva/);
  assert.equal(validarMovimiento({ ...base, tipo: "ajuste", cantidad: "-2" }), null);
  assert.match(validarMovimiento({ ...base, tipo: "transferencia", deposito_origen_id: "d1" }), /mismo/);
  assert.match(validarMovimiento({ ...base, tipo: "egreso" }), /origen/);
});

test("limpia columnas que no corresponden al tipo", () => {
  const m = limpiarMovimiento({ ...base, tipo: "egreso", deposito_origen_id: "d2", proveedor: "X", empleado_id: "e1" });
  assert.equal(m.deposito_destino_id, null);
  assert.equal(m.deposito_origen_id, "d2");
  assert.equal(m.proveedor, null);
  assert.equal(m.empleado_id, "e1");
  assert.equal(m.talle, "M");
  assert.equal(m.cantidad, 5);
});

test("arma la tabla con totales, mínimos y estados", () => {
  const tipos = [{ id: "t1", nombre: "Guantes" }, { id: "t2", nombre: "Casco" }];
  const stock = [
    { deposito_id: "d1", epp_tipo_id: "t1", talle: "M", cantidad: 3 },
    { deposito_id: "d2", epp_tipo_id: "t1", talle: "M", cantidad: 4 },
    { deposito_id: "d1", epp_tipo_id: "t1", talle: "S", cantidad: 0 },
  ];
  const minimos = [{ epp_tipo_id: "t1", talle: "M", minimo: 10 }, { epp_tipo_id: "t2", talle: "", minimo: 2 }];
  const t = armarTablaStock({ stock, tipos, minimos });
  assert.deepEqual(t.map((f) => [f.nombre, f.talle, f.total, f.estado, f.faltante]), [
    ["Casco", "", 0, "sin", 2],
    ["Guantes", "S", 0, "sin", 0],
    ["Guantes", "M", 7, "bajo", 3],
  ]);
  assert.equal(stockEn(stock, "d2", "t1", "m"), 4);
});
