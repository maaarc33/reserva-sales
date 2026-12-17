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
  seed-rooms.js             crea (o actualitza) les sales de prova
  race-test.js              prova de concurrència (vegeu més avall)
  src/
    app.js                  configura Express i munta les rutes
    config.js               configuració (variables d'entorn amb valors per defecte)
    routes/                 associa cada adreça i mètode HTTP amb un controlador
    middleware/auth.js      verifica el token JWT (obligatori o opcional)
    controllers/            validació i lògica de cada operació
    models/                 esquemes de dades de Mongoose
frontend/                   aplicació Angular
```

Una petició recorre: **ruta → (middleware d'autenticació) → controlador → model → MongoDB**.

## Models de dades

- **Room**: `name` (únic), `capacity`, `location`.
- **User**: `name`, `email` (únic), `passwordHash`.
- **Reservation**: `room`, `user`, `userId`, `date` (`YYYY-MM-DD`), `startHour`, `endHour`, `slots`.

El camp `slots` conté les hores que ocupa la reserva. Per exemple, una reserva de 10 a 12 té `slots = [10, 11]`. No es guarda la disponibilitat a les sales: es calcula a partir de les reserves, per no duplicar informació.

### Índexs únics

Les regles de negoci les garanteix la base de dades amb dos índexs únics sobre `slots`:

| Índex | Regla que garanteix |
|---|---|
| `(room, date, slots)` | Una franja d'una sala només pot tenir una reserva |
| `(userId, date, slots)` | Una persona no pot tenir reserves en dues sales a la mateixa hora |

El segon índex té un `partialFilterExpression` que ignora les reserves sense propietari.

## Contracte de l'API

| Mètode i ruta | Autenticació | Cos / paràmetres | Respostes |
|---|---|---|---|
| `POST /api/auth/register` | No | `name`, `email`, `password` (mín. 6) | 201, 400, 409 (correu ja registrat) |
| `POST /api/auth/login` | No | `email`, `password` | 200 `{ token, id, name }`, 400, 401 |
| `GET /api/rooms` | No | - | 200 llista de sales |
| `POST /api/rooms` | No | `name`, `capacity`, `location` | 201, 400 |
| `GET /api/rooms/:id/reservations?date=YYYY-MM-DD` | Opcional (Bearer) | - | 200 llista de reserves, 400 |
| `POST /api/reservations` | Sí (Bearer) | `room`, `date`, `startHour`, `endHour` | 201, 400, 401, 404, 409 (franja ocupada, o l'usuari ja té una reserva en aquesta franja en una altra sala) |
| `DELETE /api/reservations/:id` | Sí (Bearer) | - | 204, 401, 403 (no és teva), 404 |

Cada reserva de la consulta per sala inclou `_id`, `room`, `date`, `startHour`, `endHour` i `mine` (booleà). El camp `user` només hi apareix a les reserves pròpies, i `userId` no s'exposa mai.

Els tokens s'envien amb la capçalera `Authorization: Bearer <token>` i caduquen als 120 minuts.

## Decisions de disseny i seguretat

- **Contrasenyes**: es guarden només com a hash amb bcrypt (cost 10), mai en clar.
- **Sessions**: token JWT signat; el propietari d'una reserva surt del token, no del cos de la petició.
- **Autorització**: només el propietari pot cancel·lar una reserva (403 en cas contrari).
- **Minimització de dades**: la consulta de franges accepta autenticació opcional i només mostra el nom a les reserves pròpies; les dels altres usuaris apareixen com a "Ocupada", sense nom ni identificador.
- **Missatge d'error únic** al login si falla el correu o la contrasenya, per no revelar quins correus existeixen.
- **Validació al servidor** de tots els camps; comprovació de tipus per evitar injecció NoSQL.
- **CORS** restringit a l'origen del frontend.
- **Control de solapaments i concurrència**: comprovar si hi ha lloc i desar són dos passos, de manera que dues peticions simultànies podrien passar la comprovació a la vegada. Per això la garantia definitiva la donen els índexs únics de MongoDB. Amb `race-test.js` (10 peticions alhora) abans de l'índex es creaven diverses reserves duplicades; amb l'índex en surt exactament una.
- **Una reserva per persona i franja**: el segon índex únic impedeix que una mateixa persona reservi dues sales alhora. El servidor distingeix quin índex ha fallat (`keyPattern`) per retornar el missatge adequat.

## Posada en marxa

Requisits: Node.js, MongoDB en execució al port 27017 i Angular CLI.

```
# Backend
cd backend
npm install
node seed-rooms.js     # crea les sales (cal MongoDB en marxa)
node index.js          # http://localhost:3000

# Frontend (en una altra terminal)
cd frontend
npm install
ng serve               # http://localhost:4200
```

Variables d'entorn opcionals: `PORT`, `MONGO_URI`, `JWT_SECRET`, `CORS_ORIGIN`. En producció, `JWT_SECRET` s'ha de definir sempre.

### Sales

La interfície no té pantalla d'administració. Les sales es creen amb el script de prova, que es pot executar tantes vegades com es vulgui sense duplicar res (actualitza les que ja existeixen):

```
cd backend
node seed-rooms.js
```

Per canviar-ne el nombre o les dades, s'edita la llista del propi script. També es poden crear amb una petició:

```
curl.exe -X POST http://localhost:3000/api/rooms -H "Content-Type: application/json" -d "{\"name\":\"Sala 5\",\"capacity\":6,\"location\":\"Biblioteca\"}"
```

### Prova de concurrència

Amb el backend en marxa i una data de febrer de 2027 sense reserves:

```
cd backend
node race-test.js 2027-02-22
```

El script crea l'usuari de prova `prova@test.cat`, hi inicia sessió i llança 10 reserves simultànies de la mateixa franja. Ha de mostrar un únic `201` i nou `409`. Cada data només serveix una vegada, perquè després queda ocupada.

## Limitacions i millores possibles

- Les sales es creen sense autenticació; caldria un rol d'administrador.
- La contrasenya viatja per HTTP en local; en un desplegament real cal HTTPS amb certificat.
- El token es guarda a `localStorage`; una alternativa més segura són cookies `HttpOnly`.
- El calendari està fixat al febrer de 2027, tant al frontend com a la validació del servidor; un sistema real el parametritzaria.
- La interfície reserva d'hora en hora, tot i que l'API accepta franges més llargues.
- Els textos de la interfície estan escrits al codi; una aplicació multilingüe necessitaria internacionalització (i18n).
- Les proves són manuals i el script de concurrència; caldria afegir tests automàtics.
- Es podria afegir un interceptor d'Angular per adjuntar el token automàticament, i un desplegament amb Docker i CI/CD.