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
- **Editor Rich-Text:** Tiptap / BlockNote (basado en ProseMirror)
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
|  | Shadcn UI + Tailwind CSS | Editor Tiptap/BlockNote | NextAuth Client Context  |  |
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

El modelo conceptual incluye 4 entidad principales relacionales:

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

### 3. Variable de Entorno
Crea un archivo `.env` en la raíz del proyecto:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/notion_db?schema=public"
```

### 4. Desplegar Base de Datos Local con Docker
```bash
docker compose -f docker/docker-compose.yml up -d
```

> **pgAdmin 4:** Accesible en `http://localhost:5050`  
> - **Usuario:** `admin@admin.com` | **Contraseña:** `admin`

### 5. Ejecutar Migraciones de Prisma
```bash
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
- [ ] **Fase 2: Autenticación & Layout Base** — Integración con Auth.js (v5), navegación por subpáginas y creación de espacios de trabajo.
- [ ] **Fase 3: Editor Core de Bloques** — Tiptap/BlockNote con soporte de menú `/`, autosave debounced y papelera.
- [ ] **Fase 4: CI/CD & Despliegue Cloud** — Configuración de Neon.tech, pipelines de verificación en GitHub Actions y despliegue en Vercel.

## 📄 Licencia

Este proyecto está bajo la Licencia **MIT**. Consulta el archivo [LICENSE](LICENSE) para obtener más detalles.