# Actualización automática de APG

APG se actualiza sola, igual que APTPV: no hay que descargar ni instalar versiones a mano (salvo la primera).

| Cambio | Cómo llega al equipo |
|---|---|
| Pantallas y funciones de Gestión (el panel) | Al **actualizar el servidor**. APG carga el panel desde el servidor: no hay que reinstalar nada. |
| La aplicación en sí (este repositorio: ventana, impresión, actualización…) | **Sola, al abrir APG**. |

Al abrir APG, la pantalla de inicio busca una versión nueva en `https://<panel>/descargas/apg/latest.yml`. Si la hay, la descarga, la instala en silencio y vuelve a abrir APG. Sin conexión o sin servidor de actualizaciones, sigue con la versión instalada. Mientras está abierta, comprueba cada 4 horas y la instala al cerrar.

## Si no se actualiza (desde la 0.3.1)

Ya no falla en silencio:

- **Al abrir**, si no puede actualizar, la pantalla de inicio muestra «No se ha podido actualizar: *motivo*» durante 5 segundos y abre la versión instalada.
- **Aledepov → Buscar actualizaciones…** (o Configuración de este equipo, Ctrl+Mayús+S) → sección **Actualizaciones**: versión instalada, estado (al día, descargando con avance, descargada o el motivo del error) y última comprobación. Botones **Buscar ahora**, **Instalar y reiniciar** (cuando ya está descargada), **Descargar el instalador** (si la descarga automática falla, abre en el navegador el instalador publicado en el servidor del panel) y **Ver registro**.
- **Registro**: `%APPDATA%\APG\logs\actualizaciones.log` (máximo 256 KB; el anterior pasa a `.log.1`). Guarda versiones, la dirección de actualizaciones y los errores; nunca datos de negocio ni secretos.

| Motivo | Qué hacer |
|---|---|
| No se encuentra el servidor / no hay conexión | Revisar Internet y la dirección del panel en Configuración de este equipo. |
| El servidor tarda demasiado | Conexión lenta: «Buscar ahora» la descarga en segundo plano y se instala al cerrar. |
| El servidor no tiene publicada la actualización | Revisar la CI de este repositorio (paso «Publicar la actualización en el servidor»). |
| Esta copia no es la instalada (portátil .zip) | Instalar con `Aledepov-Setup-*.exe`: la portátil no se actualiza sola. |
| Windows no deja escribir el instalador | Antivirus o permisos: «Descargar el instalador» e instalarlo a mano. |

Las versiones anteriores a la 0.3.1 fallan en silencio: si un equipo se queda en una de ellas, se instala a mano una vez `https://<panel>/descargas/apg/Aledepov-Setup-<versión>.exe` (conserva la configuración) y desde ahí se actualiza sola.

El manifiesto lleva la huella SHA-512 del instalador, que electron-updater comprueba antes de instalar. Mientras el instalador no esté firmado, la confianza recae en el servidor HTTPS.

## Puesta en marcha (una vez, pendiente)

Hace falta lo mismo que para APTPV, con nombres propios. Se prepara en `aledepov-platform` (es del servidor) y lo ejecuta el titular:

1. **Servidor:** carpeta `/srv/aledepov/descargas/apg`, cuenta `apg-pub` (solo SFTP encerrada en esa carpeta, sin shell) y la ruta `/descargas/apg/*` en Caddy.
2. **GitHub, en este repositorio** (Settings → Secrets and variables → Actions): `APG_SSH_HOST`, `APG_SSH_KNOWN_HOSTS` y `APG_SSH_KEY`. Nunca en el chat ni en Git.
3. Actions → «APG de escritorio (Windows)» → **Run workflow** sobre `main` publica la versión actual. Desde entonces, cada fusión en `main` publica la versión nueva; `latest.yml` se sube el último.

Sin esos secretos, la CI construye el instalador y lo deja en Artifacts, pero no publica.
