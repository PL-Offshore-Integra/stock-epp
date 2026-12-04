# Stock EPP

Manejo del stock de elementos de protección personal (EPP) de **PL Offshore**, parte del ERP Integra.

## Pantallas

- **Stock actual**: existencias por EPP + talle y por depósito/buque, total, mínimo, cantidad a reponer y estado.
- **Movimientos**: ingresos (compras), egresos (entregas, bajas), transferencias entre depósitos/buques
  y ajustes de inventario (+/−), con historial filtrable.
- **Entregas a descontar**: las entregas cargadas en `control-documentario-epp` que todavía no
  descontaron stock. Se elige el depósito de origen y se descuentan (una sola vez por ítem).
- **Configuración**: depósitos y buques, stock mínimo por EPP + talle, tipos de EPP.

## Base de datos

Supabase compartido de Integra (`mwrhonkvcyyueixbdrat`). Migración en
`supabase/migrations/20261204120000_stock_epp.sql`:

| Objeto | Qué es |
|---|---|
| `epp_depositos` | Depósitos y buques |
| `epp_movimientos` | Libro de movimientos (el stock se calcula de acá; no se guarda) |
| `epp_stock_minimos` | Mínimo por EPP + talle (total entre depósitos) |
| `epp_stock` (vista) | Stock actual por depósito / EPP / talle |

Reutiliza `epp_tipos`, `empleados`, `epp_entregas` y `epp_entrega_items` de Control Documentario.
`epp_movimientos.entrega_item_id` es único, así una entrega no se descuenta dos veces.

## Desarrollo

```
npm install
cp .env.example .env.local   # completar VITE_SUPABASE_ANON_KEY
npm run dev                   # http://localhost:5190
npm test                      # lógica de stock (src/lib/stock.js)
```

Para Vercel: variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
