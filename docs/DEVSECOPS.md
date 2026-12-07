# DevSecOps en EntradasYa

Esta ampliación añade escaneos a GitHub Actions sin sustituir ni editar los Dockerfiles, `scripts/docker-local.mjs`, `scripts/scan-docker-local.mjs`, `INICIAR-DOCKER.cmd` ni `DETENER-DOCKER.cmd`.

## Arquitectura real del proyecto

EntradasYa no usa Docker Compose. El lanzador propio `node scripts/docker-local.mjs` construye las ocho imágenes (`web`, `auth`, `events`, `orders`, `payments`, `tickets`, `notifications`, `checkin`) y administra PostgreSQL/Mailpit. Los pipelines reutilizan este mecanismo.

## Workflows

| Archivo | Herramienta | Qué analiza | Condición de bloqueo |
|---|---|---|---|
| `01-gitleaks.yml` | Gitleaks | Secretos en el repositorio e historial Git | Secretos detectados |
| `02-conftest.yml` | Conftest / Rego | Políticas de seguridad de los workflows | `permissions: write-all` o `pull_request_target` |
| `03-trivy.yml` | Trivy | Vulnerabilidades de las ocho imágenes Docker | Una o más HIGH o CRITICAL |
| `04-owasp-zap.yml` | OWASP ZAP Baseline | Superficie web de la aplicación iniciada en el runner | Alertas que la acción marque como fallo |
| `05-tenable.yml` | Tenable Cloud Security | Vulnerabilidades de las ocho imágenes | Umbral HIGH configurado en Tenable |

Los cuatro primeros workflows se ejecutan en push a `main`/`master`, pull requests y manualmente. Tenable se mantiene desactivado hasta configurar credenciales y habilitarlo expresamente.

## Preparación de GitHub

1. Sube esta ampliación a GitHub.
2. En el repositorio, abre **Settings → Secrets and variables → Actions**.
3. Cuando tengas Tenable Cloud Security con licencia de Container Image Scanning, crea el secret `TENABLE_API_TOKEN`.
4. En **Variables**, crea `ENABLE_TENABLE` con valor `true` para activar el workflow Tenable. Si se deja sin definir, el job queda omitido; no se simula una ejecución.
5. En **Settings → Branches → Branch protection rules** (o Rulesets), protege `main` y marca como obligatorios los checks de Gitleaks, Conftest, Trivy y OWASP ZAP. Añade Tenable como obligatorio solo después de activarlo y validar que corre en todos los PRs pertinentes.

Tenable requiere una cuenta y licencia compatibles. Su acción oficial acepta `api-token`, `api-url`, `name`, `min-severity` y `fail-on-min-severity`; el pipeline construye las ocho imágenes con el lanzador del proyecto antes de analizarlas.

## CyberLens (cyberlens.com)

La URL facilitada (`cyberlens.com`) describe un SOC gestionado que puede ingerir señales de tecnologías compatibles mediante API; no publica un endpoint genérico documentado para iniciar un escaneo de estas imágenes desde GitHub Actions. Por eso no se agrega un workflow que finja escanear o que envíe datos a un endpoint inventado. Cuando el proveedor facilite el contrato de integración (URL, autenticación, esquema de eventos y método de recepción), se puede añadir un paso de notificación de alertas. CyberLens es una integración SOC/alertas, no se cuenta como sustituto de Trivy, ZAP o Tenable.

## Umbrales y resultados

- Trivy reutiliza `scripts/scan-docker-local.mjs`, que descarga la base de vulnerabilidades y escanea las ocho imágenes localmente sin dar acceso de red al contenedor escáner durante el análisis. `scripts/check-trivy-threshold.mjs` falla el job si encuentra HIGH o CRITICAL. Se puede ajustar con `TRIVY_BLOCK_SEVERITIES`.
- ZAP usa el escaneo Baseline pasivo contra `http://127.0.0.1:18080`; no es un pentest activo. El entorno se detiene incluso si el escaneo falla.
- Gitleaks usa historial completo (`fetch-depth: 0`) para no limitarse al último commit.
- Conftest valida las políticas Rego incluidas en `policy/github-actions/`.

## Prueba local

Requisitos: Docker Desktop en modo Linux y Node.js 24. Desde la raíz del proyecto:

```powershell
node scripts/docker-local.mjs build
node scripts/scan-docker-local.mjs --update-db
node scripts/scan-docker-local.mjs
node scripts/check-trivy-threshold.mjs
```

Para iniciar la aplicación que será probada por ZAP:

```powershell
node scripts/docker-local.mjs start
```

Abrir `http://localhost:18080`. Al terminar:

```powershell
node scripts/docker-local.mjs stop
```

Los reportes locales de Trivy quedan en `.local/docker/security/` (directorio excluido de Git). GitHub Actions conserva los reportes como artifacts por 14 días.

## Importante: bloqueo real de merges

Un workflow en estado `failure` no bloquea por sí solo la integración si la rama permite merges sin checks obligatorios. Configura la protección de `main` y selecciona los checks requeridos. Para Tenable, no lo marques como requerido mientras permanezca deshabilitado.
