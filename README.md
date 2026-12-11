# 🎭 Plataforma de Eventos e Inscripciones (Castings Teatrales y Audiovisuales)

API REST modular y escalable para la gestión de eventos, audiciones y castings en Córdoba Capital. Permite a los usuarios consultar convocatorias y eventos artísticos, registrarse y autenticarse mediante **Passport.js** con JWT almacenado en cookies `HttpOnly`, y consultar su sesión activa.

> Proyecto desarrollado para la cursada de **Programación Backend II - Coderhouse**.

---

## 🚀 Tecnologías Utilizadas

* **Node.js** (v20+ con soporte nativo para módulos ESM)
* **Express.js** (Framework web minimalista para routing y middlewares)
* **MongoDB & Mongoose** (Base de datos NoSQL y ODM para modelado de datos)
* **Passport.js** (`passport`, `passport-local`, `passport-jwt`) (Estrategias centralizadas de autenticación)
* **Bcrypt** (Algoritmo de hashing seguro para contraseñas)
* **JsonWebToken (JWT)** (Generación y verificación de tokens de autenticación)
* **Cookie-Parser** (Lectura y manejo de cookies `HttpOnly` en Express)
* **Dotenv** (Gestión segura de variables de entorno)
* **Node Test Runner** (`node:test` y `node:assert` nativos)

---

## ⚙️ Configuración de Variables de Entorno

1. Copiá el archivo `.env.example` en la raíz del proyecto y renombralo a `.env`:
   ```bash
   cp .env.example .env
   ```
2. Configurá las variables según tu entorno:
   * `PORT`: Puerto de escucha del servidor (por defecto `8080`).
   * `NODE_ENV`: Entorno de ejecución (`development` / `production`).
   * `MONGO_URL`: URI de conexión a la base de datos MongoDB.
   * `JWT_SECRET`: Clave secreta para la firma de tokens JWT.
   * `JWT_EXPIRES_IN`: Tiempo de expiración de los tokens JWT (por ejemplo `1h`).

---

## 📦 Instalación y Ejecución

1. **Clonar el repositorio e ingresar a la carpeta:**
   ```bash
   git clone <URL_DEL_REPOSITORIO>
   cd proyecto-backend-2
   ```

2. **Instalar dependencias:**
   ```bash
   npm install
   ```

3. **Ejecución por entornos (`development`, `production`, `test`):**
   * **Desarrollo (`NODE_ENV=development`):**
     ```bash
     npm run dev
     ```
     Lee las variables desde `.env`. La cookie `currentUser` usa `httpOnly: true`, `sameSite: 'lax'` y `secure: false` para poder probar normalmente sobre `http://localhost:8080` (Postman o navegador local).
   * **Producción (`NODE_ENV=production`):**
     ```bash
     NODE_ENV=production npm start
     ```
     *(En PowerShell de Windows: `$env:NODE_ENV="production"; npm start`, o definiendo `NODE_ENV=production` en el panel del hosting/`.env` del servidor)*. Al detectar `NODE_ENV === 'production'`, la cookie `currentUser` activa automáticamente `secure: true` para viajar únicamente por HTTPS.
   * **Tests automatizados (`test`):**
     ```bash
     npm test
     ```
     Ejecuta `node --import ./test/env.setup.js --test`. Precarga variables de prueba no sensibles (`JWT_SECRET`, `NODE_ENV=test`) para que toda la suite sea autocontenida y corra sin depender de un archivo `.env` ni conexión a MongoDB Atlas.

---

## 🏛️ Arquitectura por Capas

El proyecto está diseñado siguiendo una arquitectura en capas desacoplada para garantizar escalabilidad, legibilidad y facilidad de testing:

```text
src/
├── app.js               # Configuración de Express, cookie-parser, Passport y montaje de rutas (sin listen)
├── server.js            # Punto de entrada operacional: conexión a MongoDB y listen del servidor
├── config/              # Variables de entorno, conexión a MongoDB y estrategias de Passport (passport.config.js)
├── routes/              # Definición de endpoints HTTP (health, sessions, events, users) y middlewares
├── controllers/         # Recepción de peticiones (req), manejo de cookies/JWT y envío de respuestas
├── services/            # Lógica de negocio de eventos (incluyendo propiedad) y administración de usuarios
├── repositories/        # Abstracción de acceso a datos independiente del motor de base de datos
├── dao/                 # Data Access Object: operaciones directas de persistencia con Mongoose
├── models/              # Esquemas y modelos de datos (User, Event)
├── middlewares/         # auth.middleware.js (passportCall -> 401) y authorize.middleware.js (authorizeRoles -> 403)
└── utils/               # Funciones utilitarias transversales (hash.js con bcrypt, jwt.js con jsonwebtoken)
```

---

## 🔐 Estrategias de Autenticación (Passport.js)

Toda la lógica de autenticación y validación de credenciales está centralizada en `src/config/passport.config.js` e inicializada desde `src/app.js` mediante `initializePassport()` y `passport.initialize()`. Las rutas delegan en Passport con sesiones deshabilitadas (`session: false`) usando el wrapper `passportCall(strategy)` de `src/middlewares/auth.middleware.js`.

| Estrategia | Tipo | Qué hace |
| :--- | :--- | :--- |
| `register` | `passport-local` | Valida campos obligatorios, formato de email y longitud mínima de contraseña; normaliza email; verifica unicidad (`409`); hashea con `bcrypt` y crea el usuario con rol `user` por defecto (sin devolver `password`). |
| `login` | `passport-local` | Normaliza el email, busca el usuario y compara la contraseña con `comparePassword`. Si falla responde `401` `"Credenciales inválidas"`. Si coincide, entrega `{ id, email, role }` en `req.user` para que el **controller** firme el JWT y guarde la cookie `currentUser` (`httpOnly: true`). |
| `current` | `passport-jwt` | Extrae el token desde la cookie `currentUser`, verifica firma y expiración con `JWT_SECRET` y carga `{ id, email, role }` en `req.user` (o responde `401` `"No autenticado"` si no hay token válido). |

> **Nota sobre Logout:** `POST /api/sessions/logout` limpia directamente la cookie `currentUser` desde `sessions.controller.js`, sin requerir pasar por Passport.

### Preparación para futuros providers externos
La estructura de `src/config/passport.config.js` queda preparada para incorporar nuevas estrategias de autenticación con **providers externos (Google, GitHub, etc.)** registrándolas dentro de `initializePassport()`, **sin necesidad de modificar `src/app.js`** ni reescribir el manejo de JWT y cookies.

---

## 🛡️ Roles, Autorización y Matriz de Permisos

El modelo `User` soporta los roles **`user`** (asignado por defecto), **`organizer`** y **`admin`**. Por seguridad, el registro público (`POST /api/sessions/register`) ignora cualquier campo `role` enviado en el body y crea siempre cuentas con rol `user`.

### Diferencia entre `401` y `403`
* **`401 Unauthorized` (`auth.middleware.js` / `passportCall('current')`):** El usuario **no está autenticado** (falta la cookie `currentUser`, el token venció o fue alterado). Respuesta: `{ "status": "error", "message": "No autenticado" }`.
* **`403 Forbidden` (`authorize.middleware.js` / `authorizeRoles(...)` y control de propiedad):** El usuario **sí está autenticado**, pero su rol no tiene permiso para esa ruta o intenta modificar/cancelar un evento ajeno. Respuesta: `{ "status": "error", "message": "No tenés permisos para realizar esta acción" }` (o `"No tenés permisos para modificar este evento"`).

### Matriz de permisos

| Acción | `user` | `organizer` | `admin` |
| :--- | :---: | :---: | :---: |
| Consultar eventos publicados (`GET /api/events`) | ✅ | ✅ | ✅ |
| Crear eventos (`POST /api/events`) | ❌ | ✅ | ✅ |
| Modificar/cancelar eventos propios (`PUT` / `PATCH /api/events/:eid/cancel`) | ❌ | ✅ | ✅ |
| Modificar/cancelar cualquier evento | ❌ | ❌ | ✅ |
| Ver todos los usuarios (`GET /api/users`) | ❌ | ❌ | ✅ |

---

## 📋 Resumen de Rutas

| Método | Ruta | Descripción | Auth / Roles |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Verifica el estado operativo del servidor | Pública |
| `GET` | `/api/events` | Lista eventos y castings publicados | Pública (`user`, `organizer`, `admin`) |
| `POST` | `/api/events` | Crea un evento asignando al usuario como `organizer` | JWT + `organizer`, `admin` |
| `PUT` | `/api/events/:eid` | Modifica un evento (propio para `organizer`, cualquiera para `admin`) | JWT + `organizer` (dueño), `admin` |
| `PATCH` | `/api/events/:eid/cancel` | Cancela un evento (`status: 'cancelled'`) | JWT + `organizer` (dueño), `admin` |
| `POST` | `/api/sessions/register` | Registra un nuevo usuario (siempre rol `user`) | Pública |
| `POST` | `/api/sessions/login` | Inicia sesión y guarda JWT en cookie `currentUser` (`HttpOnly`) | Pública |
| `GET` | `/api/sessions/current` | Devuelve `{ id, email, role }` del usuario autenticado | JWT (cualquier rol autenticado) |
| `POST` | `/api/sessions/logout` | Cierra la sesión eliminando la cookie `currentUser` | Pública |
| `GET` | `/api/users` | Lista todos los usuarios registrados (sin `password`) | JWT + `admin` únicamente |

---

## 🔌 Documentación de Endpoints

### 1. Sistema & Health Check

#### `GET /api/health`
Verifica que el servidor esté activo.

* **Respuesta exitosa (`200 OK`):**
```json
{
  "status": "ok",
  "message": "Servidor activo"
}
```

---

### 2. Eventos (Castings y Convocatorias)

#### `GET /api/events`
Lista los eventos y castings publicados (`status: "published"`).

* **Respuesta exitosa (`200 OK`):**
```json
{
  "status": "success",
  "payload": []
}
```

#### `POST /api/events`
Crea un evento nuevo. Protegida por `passportCall('current')` + `authorizeRoles('organizer', 'admin')`. Asigna automáticamente `organizer` con el `id` del usuario autenticado.

* **Request (JSON):**
```json
{
  "title": "Casting Obra Córdoba 2026",
  "description": "Audición abierta para actores y actrices",
  "category": "Teatro",
  "date": "2026-12-20T19:00:00.000Z",
  "location": "Teatro Real, Córdoba Capital",
  "capacity": 30,
  "price": 0,
  "status": "published"
}
```

* **Respuesta exitosa (`201 Created`):**
```json
{
  "status": "success",
  "payload": {
    "id": "6b1b5762409cd6d946555c70",
    "title": "Casting Obra Córdoba 2026",
    "description": "Audición abierta para actores y actrices",
    "category": "Teatro",
    "date": "2026-12-20T19:00:00.000Z",
    "location": "Teatro Real, Córdoba Capital",
    "capacity": 30,
    "price": 0,
    "status": "published",
    "organizer": "6b1b551b086202c5bbb3d789"
  }
}
```

* **Errores posibles:**
  * `401 Unauthorized` (sin cookie o token inválido): `{ "status": "error", "message": "No autenticado" }`
  * `403 Forbidden` (rol `user`): `{ "status": "error", "message": "No tenés permisos para realizar esta acción" }`

#### `PUT /api/events/:eid` y `PATCH /api/events/:eid/cancel`
Modifica datos o cancela (`status: "cancelled"`) un evento existente. Protegidas para roles `organizer` y `admin`, validando **propiedad del recurso**: un `organizer` solo puede modificar/cancelar sus propios eventos, mientras que `admin` puede hacerlo sobre cualquiera.

* **Error de propiedad (`403 Forbidden` — `organizer` sobre evento ajeno):**
```json
{
  "status": "error",
  "message": "No tenés permisos para modificar este evento"
}
```

---

### 3. Sesiones y Autenticación

#### `POST /api/sessions/register`
Delega en la estrategia `'register'` de **Passport.js** (`passport-local`). Valida campos obligatorios, formato de email, longitud mínima de contraseña (6 caracteres), normaliza el email (`trim` y `lowercase`), evita duplicados, hashea la contraseña mediante `bcrypt` y registra al usuario en MongoDB asignando el rol `user` por defecto.

* **Request (JSON):**
```json
{
  "first_name": "Ana",
  "last_name": "Pérez",
  "email": "Ana@Mail.com",
  "password": "Secreta123"
}
```

* **Respuesta exitosa (`201 Created`):**
*(El email se guarda normalizado y nunca se devuelve la contraseña)*
```json
{
  "status": "success",
  "payload": {
    "id": "6721...",
    "first_name": "Ana",
    "last_name": "Pérez",
    "email": "ana@mail.com",
    "role": "user"
  }
}
```

* **Errores posibles:**
  * `400 Bad Request` (Faltan campos obligatorios o formato inválido):
    ```json
    {
      "status": "error",
      "message": "Faltan campos obligatorios"
    }
    ```
  * `409 Conflict` (El email ya existe):
    ```json
    {
      "status": "error",
      "message": "El email ya está registrado"
    }
    ```

---

#### `POST /api/sessions/login`
Delega la validación de `email` y `password` en la estrategia `'login'` de **Passport.js** (`passport-local` + `comparePassword`). Tras la autenticación exitosa, **`sessions.controller.js`** (no la estrategia) firma un JWT con `{ id, email, role }` y lo guarda en la cookie **`currentUser`** (`httpOnly: true`, `sameSite: 'lax'`, `maxAge: 3600000`, `secure: true` solo en producción).

* **Request (JSON):**
```json
{
  "email": "ana@mail.com",
  "password": "Secreta123"
}
```

* **Respuesta exitosa (`200 OK`):**
*(Además setea la cookie `currentUser` `HttpOnly` en la cabecera `Set-Cookie`)*
```json
{
  "status": "success",
  "message": "Login correcto"
}
```

* **Errores posibles:**
  * `400 Bad Request` (Falta email o password):
    ```json
    {
      "status": "error",
      "message": "Faltan campos obligatorios"
    }
    ```
  * `401 Unauthorized` (Email inexistente o contraseña incorrecta — mensaje genérico):
    ```json
    {
      "status": "error",
      "message": "Credenciales inválidas"
    }
    ```

---

#### `GET /api/sessions/current`
Ruta protegida mediante la estrategia `'current'` de **Passport.js** (`passport-jwt` vía `passportCall('current')`). Extrae el JWT de la cookie `currentUser`, verifica firma y expiración, deja los datos en `req.user` y devuelve la sesión actual sin exponer la contraseña.

* **Request:** Enviar cookie `currentUser` (Postman y navegadores la adjuntan automáticamente después del login).

* **Respuesta exitosa (`200 OK`):**
```json
{
  "status": "success",
  "payload": {
    "id": "6ae38ab40124d87089a05e00",
    "email": "ana@mail.com",
    "role": "user"
  }
}
```

* **Error posible (`401 Unauthorized` — sin cookie, token inválido o expirado):**
```json
{
  "status": "error",
  "message": "No autenticado"
}
```

---

#### `POST /api/sessions/logout`
Cierra la sesión actual eliminando la cookie `currentUser`.

* **Respuesta exitosa (`200 OK`):**
```json
{
  "status": "success",
  "message": "Sesión cerrada"
}
```

---

### 4. Usuarios (Administración)

#### `GET /api/users`
Devuelve la lista completa de usuarios registrados sin exponer el campo `password`. Protegida con `passportCall('current')` + `authorizeRoles('admin')`.

* **Respuesta exitosa (`200 OK` — rol `admin`):**
```json
{
  "status": "success",
  "payload": [
    {
      "id": "6ae38ab40124d87089a05e00",
      "first_name": "Ana",
      "last_name": "Pérez",
      "email": "ana@mail.com",
      "role": "user"
    }
  ]
}
```

* **Errores posibles:**
  * `401 Unauthorized` (sin sesión): `{ "status": "error", "message": "No autenticado" }`
  * `403 Forbidden` (roles `user` u `organizer`): `{ "status": "error", "message": "No tenés permisos para realizar esta acción" }`

---

## 📸 Evidencia de Pruebas

### 1. Registro exitoso en Postman (Status 201 Created)
![Registro Postman](./docs/postman-registro201.png)

### 2. Contraseña hasheada en MongoDB Atlas
![Hash en MongoDB](./docs/mongo-hash.png)

### 3. Login exitoso y cookie HttpOnly en Postman (Status 200 OK)
![Login Postman](./docs/postman-login200.png)

### 4. Ruta protegida /current con cookie válida (Status 200 OK)
![Current 200 Postman](./docs/postman-current200.png)

### 5. Ruta protegida /current sin cookie luego de logout (Status 401 Unauthorized)
![Current 401 Postman](./docs/postman-current401.png)

### 6. Creación de evento bloqueada para rol `user` (Status 403 Forbidden)
![Events User 403](./docs/postman-events-user403.png)

### 7. Creación de evento permitida para rol `organizer` (Status 201 Created)
![Events Organizer 201](./docs/postman-events-organizer201.png)

### 8. Ruta administrativa `/api/users` bloqueada para rol `organizer` (Status 403 Forbidden)
![Users Organizer 403](./docs/postman-users-organizer403.png)

### 9. Ruta administrativa `/api/users` permitida para rol `admin` (Status 200 OK)
![Users Admin 200](./docs/postman-users-admin200.png)