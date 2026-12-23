# Aledepov (Windows) — ahora ALEDEPOV

> **Nombre:** la aplicación se llama **Aledepov** (decisión del titular, 2026-12-15). Ventana, menú, pantalla de inicio, acceso directo, instalador (`Aledepov-Setup-<versión>.exe`) y «Aplicaciones instaladas» de Windows muestran «Aledepov». Por compatibilidad no cambian los identificadores internos: `appId` `es.aledepov.apg` (las instalaciones de APG se actualizan solas a Aledepov), la carpeta de configuración `%APPDATA%\APG` (cada equipo conserva su servidor y ajustes), la marca `ALEDEPOV-APG/` del agente de usuario y `app: "apg"` del puente (el panel la sigue reconociendo), la carpeta de actualizaciones `/descargas/apg/` y los secretos `APG_SSH_*`. «APG» queda como nombre interno del repositorio.

**APG (ALEDEPOV Gestión)** es el software de gestión empresarial de ALEDEPOV para autónomos y empresas en España. Reúne tres áreas en un solo programa: **Gestión** (facturación, stock, tarifas, comisiones), **Contabilidad (APC)** y **Laboral (APL)**. Este repositorio es su aplicación de escritorio para Windows.

APG abre **Gestión** del panel de ALEDEPOV (`https://panel.aledepov.es/gestion`) en su propia ventana. Los datos siguen en el servidor: la aplicación no guarda artículos, clientes ni facturas en el PC. Las pantallas, la API y la base de datos viven en [`phonmarcos-collab/aledepov-platform`](https://github.com/phonmarcos-collab/aledepov-platform); el TPV, en [`phonmarcos-collab/aptpv`](https://github.com/phonmarcos-collab/aptpv). Gestión da de alta y cambia; el TPV solo vende y recibe esos cambios.

## Qué añade frente al navegador

- **Ventana propia** con pantalla de inicio, maximizada (o a pantalla completa).
- **Actualización automática** al abrir (ver [docs/APG-ACTUALIZACIONES.md](docs/APG-ACTUALIZACIONES.md)).
- **Impresión** de facturas y listados con el diálogo de Windows.
- **Solo el panel dentro**: los enlaces externos se abren en el navegador del sistema.
- **Sin conexión**: muestra «No se puede conectar con el panel», con Reintentar y Configuración.

Atajos: **F5** recarga, **F11** pantalla completa, **Ctrl+Inicio** vuelve a Gestión, **Ctrl+Mayús+C** abre Contabilidad (APC), **Ctrl+Mayús+L** abre Laboral (APL), **Ctrl+Mayús+S** abre la configuración de este equipo (dirección del panel y pantalla completa).

## Instalar

1. Descarga `Aledepov-Setup-<versión>.exe` (hasta la 0.2.0, `APG-Setup-<versión>.exe`) en GitHub: Actions → «APG de escritorio (Windows)» → última ejecución → Artifacts.
2. Ejecuta el instalador. Si aparece «Windows protegió su PC», pulsa **Más información → Ejecutar de todas formas** (aún no está firmado).
3. Abre **APG** y entra con tu usuario del panel.

## Desarrollo

```bash
npm ci
npm start -- --url=http://localhost:3000   # panel local
npm run dist:win          # en Windows: instalador .exe y .zip en dist/
npm run dist:win:linux    # en Linux: solo .zip
```

Antes de publicar una versión, sube `version` en `package.json`.

## 0.2.0

- APG = ALEDEPOV Gestión, con sus tres áreas: Gestión, Contabilidad (APC) y Laboral (APL). Menú APG → «Ir a Contabilidad (APC)» y «Ir a Laboral (APL)», y pantalla de inicio «ALEDEPOV Gestión · Gestión · Contabilidad · Laboral».

## 0.1.0

- Base del programa a partir de APTPV 1.4.3: ventana, pantalla de inicio, sin conexión, configuración de este equipo, impresión con diálogo y actualización automática por `https://<panel>/descargas/apg/`.
- Sin lo propio del mostrador (impresión de tickets sin diálogo, cajón, puertos serie y USB, 2º monitor, ofertas de operadores).
