# APG — instrucciones para Claude Code

## Misión
APG (gestión) es el software de gestión empresarial de ALEDEPOV para autónomos y empresas en España,
orientado a organizar la facturación y la administración diaria. Este repositorio es su **aplicación de
escritorio para Windows** (Electron): abre Gestión del panel (`https://<panel>/gestion`) en su propia
ventana, con pantalla de inicio y actualización automática.

Funciones objetivo (decisión del titular, 2026-12-10):
- Gestión comercial completa con control de stock, artículos, almacenes, familias y tarifas.
- Creación de facturas desde pedidos y facturación periódica de servicios.
- Gestión de suplidos, retenciones, vendedores y comisiones.
- Emisión de Factura-e para administraciones públicas y trabajo con el SII.
- Control de trazabilidad por series y lotes, tallas, colores y dimensiones auxiliares.
- Configuración del enlace contable con otros programas.

Factura-e y SII son objetivos: no se conecta con AEAT ni con FACe sin autorización expresa del titular,
ni se afirma cumplimiento fiscal sin validación de la asesoría.

## Qué vive aquí y qué no
- **Aquí:** la aplicación (`src/`), su instalador NSIS, la CI de Windows y la publicación de
  actualizaciones.
- **En `phonmarcos-collab/aledepov-platform`:** las pantallas de Gestión (Next.js), la API (NestJS), las
  migraciones de PostgreSQL y el servidor (Caddy, scripts). Son la única fuente de verdad: no se
  duplican aquí. Las funciones de APG se construyen allí y APG las muestra.
- **Hermano:** `phonmarcos-collab/aptpv` (el TPV). Gestión da de alta y cambia; el TPV solo vende.
- **Memoria:** documento «APG» en Claude.

## Reglas (del titular y de aledepov-platform/CLAUDE.md)
- Responde en español, como consultor senior.
- Pantallas como las imágenes que envía el titular (modelo DELSOL), con marca y colores de ALEDEPOV
  (azul, verde y blanco); nunca marca ni colores de DELSOL. No quites nada sin que se pida.
- Fusionar solo cuando el titular dice «fusiona» y con la CI en verde.
- Nunca secretos en Git ni en el chat. No desplegar, migrar datos reales ni conectar servicios
  externos sin autorización explícita. Datos reales de PHONMARCOS nunca en Git, pruebas ni capturas.
- Seguridad de Electron: `contextIsolation`, `sandbox`, sin `nodeIntegration`; solo navega por el
  origen del panel; IPC validado (remitente = ventana principal y mismo origen); sin permisos de
  dispositivos. Ningún dato de negocio en el equipo.
- Cada cambio de la aplicación sube la versión de `package.json` (los equipos solo instalan versiones
  mayores). Dependencias nuevas solo justificadas (mantenimiento, licencia, superficie de ataque).

## Comandos
- `npm ci` · `npm run check` · `npm audit --audit-level high`
- Instalador: lo genera GitHub Actions («APG de escritorio (Windows)»); en `main` se publica solo si
  existen los secretos `APG_SSH_*` (ver `docs/APG-ACTUALIZACIONES.md`).
