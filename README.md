# Reserva de sales d'estudi

Aplicació web per reservar sales d'estudi per franges horàries d'una hora, inspirada en el servei de la URV. El calendari cobreix el mes de febrer de 2027 (28 dies) i les franges van de 8:00 a 22:00.

## Tecnologies

| Capa | Tecnologia |
|---|---|
| Frontend | Angular 22 (components standalone, signals) |
| Backend | Node.js + Express |
| Persistència | MongoDB amb Mongoose |
| Seguretat | bcryptjs (contrasenyes) i JWT (sessions) |

## Arquitectura

```
Navegador (Angular)  --HTTP/JSON-->  Express (API REST)  -->  MongoDB
```

El backend segueix una arquitectura per capes, amb una única responsabilitat per carpeta:

```
backend/
  index.js                  arrencada: connexió a MongoDB i servidor
  race-test.js              prova de concurrència (vegeu més avall)
  src/
    app.js                  configura Express i munta les rutes
    config.js               configuració (variables d'entorn amb valors per defecte)
    routes/                 associa cada adreça i mètode HTTP amb un controlador
    middleware/auth.js      verifica el token JWT
    controllers/            validació i lògica de cada operació
    models/                 esquemes de dades de Mongoose
frontend/                   aplicació Angular
```

Una petició recorre: **ruta → (middleware d'autenticació) → controlador → model → MongoDB**.

## Models de dades

- **Room**: `name` (únic), `capacity`, `location`.
- **User**: `name`, `email` (únic), `passwordHash`.
- **Reservation**: `room`, `user`, `userId`, `date` (`YYYY-MM-DD`), `startHour`, `endHour`, `slots` (hores ocupades).

## Contracte de l'API

| Mètode i ruta | Autenticació | Cos / paràmetres | Respostes |
|---|---|---|---|
| `POST /api/auth/register` | No | `name`, `email`, `password` (mín. 6) | 201, 400, 409 (correu ja registrat) |
| `POST /api/auth/login` | No | `email`, `password` | 200 `{ token, id, name }`, 400, 401 |
| `GET /api/rooms` | No | - | 200 llista de sales |
| `POST /api/rooms` | No | `name`, `capacity`, `location` | 201, 400 |
| `GET /api/rooms/:id/reservations?date=YYYY-MM-DD` | No | - | 200 llista de reserves, 400 |
| `POST /api/reservations` | Sí (Bearer) | `room`, `date`, `startHour`, `endHour` | 201, 400, 401, 404, 409 (franja ocupada) |
| `DELETE /api/reservations/:id` | Sí (Bearer) | - | 204, 401, 403 (no és teva), 404 |

Els tokens s'envien amb la capçalera `Authorization: Bearer <token>` i caduquen als 120 minuts.

## Decisions de disseny i seguretat

- **Contrasenyes**: es guarden només com a hash amb bcrypt (cost 10), mai en clar.
- **Sessions**: token JWT signat; el propietari d'una reserva surt del token, no del cos de la petició.
- **Autorització**: només el propietari pot cancel·lar una reserva (403 en cas contrari).
- **Missatge d'error únic** al login si falla el correu o la contrasenya, per no revelar quins correus existeixen.
- **Validació al servidor** de tots els camps; comprovació de tipus per evitar injecció NoSQL.
- **CORS** restringit a l'origen del frontend.
- **Control de solapaments i concurrència**: un índex únic de MongoDB sobre (sala, data, hora) garanteix que dues peticions simultànies no puguin reservar la mateixa franja. Amb `race-test.js` (10 peticions alhora) abans de l'índex es creaven diverses reserves duplicades; amb l'índex en surt exactament una.

## Posada en marxa

Requisits: Node.js, MongoDB en execució al port 27017 i Angular CLI.

```
# Backend
cd backend
npm install
node index.js          # http://localhost:3000

# Frontend (en una altra terminal)
cd frontend
npm install
ng serve               # http://localhost:4200
```

Variables d'entorn opcionals: `PORT`, `MONGO_URI`, `JWT_SECRET`, `CORS_ORIGIN`. En producció, `JWT_SECRET` s'ha de definir sempre.

### Crear la primera sala

La interfície no té pantalla d'administració; la sala es crea amb una petició:

```
curl.exe -X POST http://localhost:3000/api/rooms -H "Content-Type: application/json" -d "{\"name\":\"Sala 1\",\"capacity\":6,\"location\":\"Biblioteca\"}"
```

### Prova de concurrència

Amb el backend en marxa i una data de febrer de 2027 sense reserves:

```
cd backend
node race-test.js 2027-02-22
```

Ha de mostrar un únic `201` i nou `409`.

## Limitacions i millores possibles

- Les sales es creen sense autenticació; caldria un rol d'administrador.
- La contrasenya viatja per HTTP en local; en un desplegament real cal HTTPS amb certificat.
- El token es guarda a `localStorage`; una alternativa més segura són cookies `HttpOnly`.
- Els textos de la interfície estan escrits al codi; una aplicació multilingüe necessitaria internacionalització (i18n).
- Es podria afegir un interceptor d'Angular per adjuntar el token automàticament i un desplegament amb Docker.