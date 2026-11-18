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
| **Despliegue** | Caja negra. | **Pipeline CI/CD Transparente** con GitHub Actions & Docker. |

---

## 🛠️ Stack Tecnológico

- **Framework:** Next.js 16 (App Router, Server Actions, RSC)
- **Lenguaje:** TypeScript
- **Estilos:** Tailwind CSS v4 + Shadcn UI
- **Editor Rich-Text:** BlockNote (basado en ProseMirror)
- **ORM & DB:** Prisma v7 + PostgreSQL 16 (Docker local / Neon.tech en producción)
- **Autenticación:** Auth.js (NextAuth.js v5)
- **Infraestructura & DevOps:** Docker, Docker Compose, pnpm, GitHub Actions

---

## 📐 Arquitectura del Sistema

El proyecto adopta un enfoque de **Monolito Modular Moderno**:

```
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
|  +----------------------------------------+------------------------------------+  |
|  | PostgreSQL (Neon.tech / Docker local)  | MinIO / S3 (Archivos & Portadas)   |  |
|  +----------------------------------------+------------------------------------+  |
+-----------------------------------------------------------------------------------+
```

---

## 🗄️ Esquema de la Base de Datos

El modelo conceptual incluye 4 entidades principales relacionales:

- **User:** Perfiles de usuario y credenciales de autenticación.
- **Workspace:** Entornos de trabajo independientes vinculados a un propietario.
- **Document:** Documentos con estructura jerárquica autorreferenciada (subpáginas).
- **Block:** Bloques de contenido ordenados por posición (`heading`, `text`, `code`, `todo`, etc.).

---

## 📦 Guía de Instalación y Desarrollo Local

### 1. Requisitos Previos
- Node.js v20+
- `pnpm` (`npm i -g pnpm`)
- Docker Desktop

### 2. Clonar e Instalar
```bash
git clone <URL_DE_TU_REPOSITORIO>
cd notion-fullstack
pnpm install
```

### 3. Configurar variables de entorno
Crea un archivo `.env` en la raíz del proyecto basándote en el siguiente esquema:

```env
# Base de datos (PostgreSQL / Prisma)
DATABASE_URL="<URL_DATABASE>"

# Autenticación (Auth.js / NextAuth)
# Genera esta clave ejecutando: npx auth secret
AUTH_SECRET=<AUTH_SECRET>

# Proveedores de OAuth (Opcional para fase posterior de producción)
# GITHUB_CLIENT_ID=""
# GITHUB_CLIENT_SECRET=""
# GOOGLE_CLIENT_ID=""
# GOOGLE_CLIENT_SECRET=""
```

### 4. Desplegar Base de Datos Local con Docker
```bash
docker compose -f docker/docker-compose.yml -p notion_app  up -d 
```

> **pgAdmin 4:** Accesible en `http://localhost:5050`  
> - **Usuario:** `admin@admin.com` | **Contraseña:** `admin`

### 5. Ejecutar Migraciones de Prisma
```bash
pnpm prisma generate
pnpm prisma migrate dev --name init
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
- [ ] **Fase 4: DevOps, GitHub Actions & Calidad de Código (SonarQube)** — Configuración de repositorios, pipelines automatizados de CI y escaneo estático de seguridad/bugs con SonarQube y despliegue inicial en Vercel.
- [ ] **Fase 5: Autenticación Avanzada (OAuth)** — Integración de proveedores adicionales (Google y GitHub) en Auth.js para acceso con un clic.
- [ ] **Fase 6: Enriquecimiento de Páginas (Iconos, Portadas y Subpáginas)** — Selector de iconos y portadas personalizadas, árbol de subpáginas desplegable mediante autorreferencia y vista dedicada de Papelera (*Trash*).

## 📄 Licencia

Este proyecto está bajo la Licencia **MIT**. Consulta el archivo [LICENSE](LICENSE) para obtener más detalles.