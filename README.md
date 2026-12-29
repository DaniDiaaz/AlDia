# AlDía

**Aplicación web de gestión de finanzas personales.**

AlDía es una aplicación diseñada para ayudar a gestionar las finanzas personales de forma sencilla e intuitiva. Permite controlar ingresos, gastos, categorías y presupuestos mensuales desde una única plataforma.

El proyecto está desarrollado con Vue 3, TypeScript, Node.js, Express y PostgreSQL, utilizando una arquitectura cliente-servidor.

---

## Características principales

- **Dashboard financiero:** consulta el balance actual, los ingresos, los gastos y el ahorro del mes.
- **Gestión de transacciones:** registra, consulta, modifica y elimina ingresos y gastos.
- **Categorías:** organiza los movimientos mediante categorías y subcategorías personalizadas.
- **Presupuestos:** establece límites mensuales por categoría y consulta el gasto realizado.
- **Estadísticas:** visualiza información sobre la actividad financiera.
- **Autenticación:** acceso de administrador mediante contraseña.
- **Datos privados:** es necesario iniciar sesión tanto para consultar como para modificar la información.
- **Exportación de datos:** descarga los movimientos en CSV o una copia de seguridad completa.
- **Configuración:** personaliza la apariencia y gestiona la contraseña de administrador.
- **Diseño responsive:** interfaz adaptada a ordenadores, tablets y dispositivos móviles.
- **Tema claro y oscuro:** posibilidad de cambiar la apariencia de la aplicación.

## Tecnologías utilizadas

### Frontend

- Vue 3
- TypeScript
- Vite
- Vue Router

### Backend

- Node.js
- Express
- TypeScript
- PostgreSQL
- JWT
- bcryptjs

### Infraestructura y despliegue

- PostgreSQL en Neon
- Vercel para el despliegue del frontend y backend
- Git y GitHub para el control de versiones

## Arquitectura del proyecto

El proyecto está organizado en tres directorios principales:

```text
AlDia/
│
├── client/                 # Aplicación frontend
│   ├── public/             # Recursos públicos e iconos
│   └── src/
│       ├── components/     # Componentes reutilizables
│       ├── composables/    # Lógica reutilizable de Vue
│       ├── router/         # Configuración de rutas
│       ├── services/       # Comunicación con la API
│       └── views/          # Páginas de la aplicación
│
├── server/                 # API backend
│   └── src/
│       ├── config/         # Configuración de la base de datos
│       ├── middleware/     # Middleware de autenticación
│       └── routes/         # Rutas de la API
│
└── database/               # Scripts SQL
```

## Instalación y ejecución local

### Requisitos previos

- Node.js
- npm
- PostgreSQL o una base de datos PostgreSQL accesible

### 1. Clonar el repositorio

```bash
git clone https://github.com/DaniDiaaz/AlDia.git
cd AlDia
```

### 2. Configurar el backend

```bash
cd server
npm install
```

Crear un archivo `.env` dentro de `server` con las variables de entorno necesarias:

```env
PORT=4000
DATABASE_URL=tu_url_de_postgresql
JWT_SECRET=tu_clave_secreta
ADMIN_PASSWORD_HASH=tu_hash_bcrypt
NODE_ENV=development
```

Iniciar el servidor en modo desarrollo:

```bash
npm run dev
```

La API estará disponible en:

```text
http://localhost:4000
```

### 3. Configurar el frontend

En otra terminal:

```bash
cd client
npm install
```

Crear un archivo `.env` dentro de `client`:

```env
VITE_API_URL=http://localhost:4000/api
```

Iniciar la aplicación:

```bash
npm run dev
```

Vite mostrará la dirección local desde la que se puede acceder a AlDía.

## API

El backend proporciona una API REST para gestionar los datos de la aplicación.

Principales grupos de rutas:

| Recurso | Ruta |
|---|---|
| Salud de la API | `/api/health` |
| Estado de la base de datos | `/api/health/db` |
| Autenticación | `/api/auth` |
| Categorías | `/api/categories` |
| Transacciones | `/api/transactions` |
| Presupuestos | `/api/budgets` |
| Exportación | `/api/export` |

Todas las rutas de categorías, transacciones, presupuestos y exportación requieren autenticación de administrador, también para consultar.

## Copia de seguridad

Desde **Configuración → Tus datos** se puede descargar una copia en SQL con las categorías, los movimientos y los presupuestos. No incluye la contraseña de administrador.

Para recuperarla en una base de datos **nueva y vacía**:

```bash
psql "url_de_la_base_nueva" -v ON_ERROR_STOP=1 -f database/schema.sql
psql "url_de_la_base_nueva" -v ON_ERROR_STOP=1 -f aldia-copia-AAAA-MM-DD.sql
```

Después, el primer inicio de sesión utiliza la contraseña correspondiente a `ADMIN_PASSWORD_HASH`.

## Seguridad

- Las contraseñas se almacenan mediante hashes bcrypt.
- La autenticación utiliza tokens JWT.
- Todas las rutas de datos están protegidas mediante middleware.
- Los intentos de inicio de sesión están limitados.
- Las credenciales y variables sensibles se mantienen fuera del repositorio mediante archivos `.env`.

**Importante:** no publiques nunca contraseñas, hashes, tokens ni cadenas de conexión reales.

## Despliegue

La aplicación está desplegada utilizando:

- **Frontend y backend:** Vercel, en un mismo proyecto y dominio.
- **Base de datos:** Neon PostgreSQL.

La configuración está en `vercel.json`: las rutas `/api` se dirigen al backend y el resto, al frontend. Cada cambio en la rama `main` se publica automáticamente.

Variables de entorno necesarias en Vercel (entorno **Production**):

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Conexión con la base de datos de Neon |
| `JWT_SECRET` | Firma de las sesiones |
| `ADMIN_PASSWORD_HASH` | Contraseña inicial, solo si la base de datos todavía no tiene ninguna |

En Vercel no hay que definir `VITE_API_URL`: el frontend utiliza la API de su mismo dominio.

## Estado del proyecto

AlDía cuenta con las funcionalidades principales implementadas y desplegadas. El proyecto continúa abierto a mejoras y nuevas funcionalidades.

---

**AlDía — Mantén tus finanzas al día.**
