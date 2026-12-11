# Actualización automática de APG

APG se actualiza sola, igual que APTPV: no hay que descargar ni instalar versiones a mano (salvo la primera).

| Cambio | Cómo llega al equipo |
|---|---|
| Pantallas y funciones de Gestión (el panel) | Al **actualizar el servidor**. APG carga el panel desde el servidor: no hay que reinstalar nada. |
| La aplicación en sí (este repositorio: ventana, impresión, actualización…) | **Sola, al abrir APG**. |

Al abrir APG, la pantalla de inicio busca una versión nueva en `https://<panel>/descargas/apg/latest.yml`. Si la hay, la descarga, la instala en silencio y vuelve a abrir APG. Sin conexión o sin servidor de actualizaciones, sigue con la versión instalada. Mientras está abierta, comprueba cada 4 horas y la instala al cerrar.

El manifiesto lleva la huella SHA-512 del instalador, que electron-updater comprueba antes de instalar. Mientras el instalador no esté firmado, la confianza recae en el servidor HTTPS.

## Puesta en marcha (una vez, pendiente)

Hace falta lo mismo que para APTPV, con nombres propios. Se prepara en `aledepov-platform` (es del servidor) y lo ejecuta el titular:

1. **Servidor:** carpeta `/srv/aledepov/descargas/apg`, cuenta `apg-pub` (solo SFTP encerrada en esa carpeta, sin shell) y la ruta `/descargas/apg/*` en Caddy.
2. **GitHub, en este repositorio** (Settings → Secrets and variables → Actions): `APG_SSH_HOST`, `APG_SSH_KNOWN_HOSTS` y `APG_SSH_KEY`. Nunca en el chat ni en Git.
3. Actions → «APG de escritorio (Windows)» → **Run workflow** sobre `main` publica la versión actual. Desde entonces, cada fusión en `main` publica la versión nueva; `latest.yml` se sube el último.

Sin esos secretos, la CI construye el instalador y lo deja en Artifacts, pero no publica.
