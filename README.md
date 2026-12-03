# 📝 OpenNotion - Fullstack Notion Clone

**OpenNotion** es un entorno de trabajo (*workspace*) todo-en-uno de código abierto pensado para la gestión de conocimiento, notas y documentación estructurada en bloques dinámicos. 

Este proyecto resuelve la necesidad de una plataforma altamente interactiva estilo Notion con **soberanía total de datos**, alto rendimiento en la renderización de texto enriquecido, autenticación propia sin licencias por usuario y un flujo DevOps automatizado.

---

## 🚀 Ventaja Competitiva vs. Notion

| Característica | Notion (SaaS) | OpenNotion |
| :--- | :--- | :--- |
| **Privacidad & Control** | Servidores de terceros. | **Soberanía total.** Datos alojados en tu propia infraestructura (Postgres / Neon). |
| **Costes** | Pago por usuario en planes pro. | **Coste $0 infra.** Libre de licencias o límites sintéticos. |
| **Personalización** | Limitado al producto cerrado. | **Extensible.** Bloques personalizados en React/TypeScript. |
| **Rendimiento** | Dependencia de red constante. | **Ultra-ligero.** React Server Components + Prisma ORM. |
| **Despliegue** | Caja negra. | **Pipeline CI/CD Transparente** con GitHub Actions, SonarCloud y Vercel. |

---

## 🛠️ Stack Tecnológico

- **Framework:** Next.js 16 (App Router, Server Actions, RSC)
- **Lenguaje:** TypeScript
- **Estilos:** Tailwind CSS v4 + Shadcn UI
- **Editor Rich-Text:** BlockNote (basado en ProseMirror)
- **ORM & DB:** Prisma v7 + PostgreSQL 16 (Docker local / Neon.tech en producción)
- **Autenticación:** Auth.js (NextAuth.js v5)
- **Testing & Calidad:** Vitest, SonarCloud
- **Infraestructura & DevOps:** Docker, Docker Compose, pnpm v12+, GitHub Actions, Vercel

---

## 📐 Arquitectura del Sistema

El proyecto adopta un enfoque de **Monolito Modular Moderno**:

```text
+-----------------------------------------------------------------------------------+
|                                 CLIENTE (BROWSER)                                 |
|  +-----------------------------------------------------------------------------+  |
|  | Shadcn UI + Tailwind CSS | Editor BlockNote     | NextAuth Client Context|  |
|  +-----------------------------------------------------------------------------+  |
+----------------------------------------+------------------------------------------+
                                         | HTTP / Server Actions / REST
                                         v
+-----------------------------------------------------------------------------------+
|                              NEXT.JS SERVER (BACKEND)                             |
|  +-------------------------+-------------------------+-------------------------+  |
|  | App Router (RSC)        | Server Actions / APIs   | Auth.js Engine          |  |
|  +-------------------------+-------------------------+-------------------------+  |
|                                        |                                          |
|                                        v                                          |
|                                Prisma ORM Client                                  |
+----------------------------------------+------------------------------------------+
                                         | Connection Pool
                                         v
+-----------------------------------------------------------------------------------+
|                             PERSISTENCIA & ALMACENAMIENTO                         |
|  +-----------------------------------------------------------------------------+  |
|  | PostgreSQL (Neon.tech / Docker local) — Workspaces, Documentos, Bloques     |  |
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+
```

---

## 🗄️ Esquema de la Base de Datos

El modelo conceptual incluye 5 entidades principales relacionales:

- **User:** Perfiles de usuario y credenciales de autenticación.
- **Workspace:** Entornos de trabajo independientes vinculados a un propietario.
- **Document:** Documentos con estructura jerárquica autorreferenciada (subpáginas) y estado de archivado.
- **Block:** Bloques de contenido ordenados por posición (`heading`, `text`, `code`, `todo`, etc.).
- **Account:** Cuentas OAuth vinculadas (Google, GitHub) asociadas a cada usuario.

---

## 📦 Guía de Instalación y Desarrollo Local

### 1. Requisitos Previos
- Node.js v20+
- `pnpm` v12+ (`npm i -g pnpm`)
- Docker Desktop

### 2. Clonar e Instalar
```bash
git clone <URL_DE_TU_REPOSITORIO>
cd notion-fullstack
pnpm install
```

### 3. Configurar variables de entorno
Crea un archivo `.env` en la raíz del proyecto a partir de `.env.example`:

```bash
cp .env.example .env
```

Completa los valores en `.env` (nunca subas `.env` al repositorio):

```env
# Base de datos (PostgreSQL / Prisma - Docker local o Neon.tech)
DATABASE_URL="<URL_DATABASE>"
POSTGRES_USER="<POSTGRES_USER>"
POSTGRES_PASSWORD="<POSTGRES_PASSWORD>"

# pgAdmin 4 (desarrollo local con Docker)
PGADMIN_DEFAULT_EMAIL="<PGADMIN_DEFAULT_EMAIL>"
PGADMIN_DEFAULT_PASSWORD="<PGADMIN_DEFAULT_PASSWORD>"

# Autenticación (Auth.js / NextAuth)
# Genera una clave segura ejecutando: npx auth secret
AUTH_SECRET="<AUTH_SECRET>"

# Proveedores de OAuth
GITHUB_CLIENT_ID=""
GITHUB_CLIENT_SECRET=""
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
```

### 4. Desplegar Base de Datos Local con Docker
```bash
docker compose -f docker/docker-compose.yml -p notion_app up -d
```

> **pgAdmin 4:** Accesible en `http://localhost:5050` usando las credenciales configuradas en `PGADMIN_DEFAULT_EMAIL` y `PGADMIN_DEFAULT_PASSWORD` (usa valores seguros y no los de ejemplo en entornos expuestos).

### 5. Ejecutar Migraciones de Prisma
```bash
pnpm prisma generate
pnpm prisma migrate dev
```

### 6. Levantar Servidor de Desarrollo
```bash
pnpm dev
```
Accede a `http://localhost:3000`.

---

## 🗺️ Roadmap de Desarrollo

- [x] **Fase 1: Setup Local & Dockerización** — Estructura Next.js 16, PostgreSQL en Docker, configuración Prisma v7 sin errores de diagnóstico y migración de tablas inicial.
- [x] **Fase 2: Autenticación & Layout Base** — Integración con Auth.js (v5), navegación por subpáginas y creación de espacios de trabajo.
- [x] **Fase 3: Editor Core de Bloques** — BlockNote con soporte de menú `/`, autosave debounced y papelera.
- [x] **Fase 4: DevOps, GitHub Actions & Calidad de Código (SonarCloud)** — Pipeline de CI/CD con GitHub Actions, tests con Vitest, análisis de calidad y Quality Gate con SonarCloud y despliegue en Vercel.
- [x] **Fase 5: Autenticación Avanzada (OAuth)** — Integración de proveedores adicionales (Google y GitHub) en Auth.js para acceso con un clic.
- [ ] **Fase 6: Enriquecimiento de Páginas (Iconos, Portadas y Subpáginas)** — Árbol de subpáginas desplegable (`parentDocumentId`) y archivado/restauración/eliminación desde el modal de archivados ya implementados; pendientes el selector de iconos, portadas personalizadas y detalles de papelera.
- [ ] **Fase 7: Enlaces Bidireccionales y Grafo de Conocimiento (Estilo Obsidian)** — Menciones internas entre documentos (`@` / `[[`), detección automática de *backlinks* y visualización interactiva de grafo de relaciones entre notas.

## 📄 Licencia

Este proyecto está bajo la Licencia **MIT**. Consulta el archivo [LICENSE](LICENSE) para obtener más detalles.