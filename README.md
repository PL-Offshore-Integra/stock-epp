# Stock EPP

Manejo del stock de elementos de protección personal (EPP) de **PL Offshore**, parte del ERP Integra.

## Alcance

- Catálogo de EPP (tipo, talle, proveedor, punto de reposición).
- Ingresos (compras / recepciones) y egresos (entregas al personal, bajas).
- Stock por depósito / buque y alertas de reposición.

## Relación con otros módulos

- `control-documentario-epp` registra las entregas de EPP a cada empleado
  (`epp_tipos`, `epp_entregas`, `epp_entrega_items`, `epp_talles_empleado`).
  Este módulo debería reutilizar `epp_tipos` y descontar stock a partir de esas entregas.
- Base de datos: Supabase compartido de Integra (cambios de esquema impactan a todas las apps).

## Stack

A definir (React + Vite como el resto de los módulos de PL Offshore, o Next.js como los módulos nuevos).
