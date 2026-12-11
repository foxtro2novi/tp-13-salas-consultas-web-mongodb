# TP 13 — Buscar y consultar reservas desde la web y la API

Aplicación web y API REST en Node.js, Express, EJS y MongoDB Atlas (Mongoose) para la gestión de reservas de salas de estudio. En esta entrega se incorporan búsqueda por fragmento de texto, filtro exacto, ordenamiento y paginación compartidos entre la vista web (`GET /reservas`) y la API (`GET /api/reservas/consulta`), conservando el CRUD completo y los contratos heredados del TP 12.

---

## 1. Instalación y configuración

1. Instalar dependencias reproducibles:

```bash
npm ci
```

2. Crear un archivo privado `.env` en la raíz a partir de `.env.example` (excluido de Git mediante `.gitignore` junto con `node_modules/`):

```env
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb+srv://USUARIO:CLAVE@HOST/reservas_salas_u13?retryWrites=true&w=majority
```

Se utiliza MongoDB Atlas Free, base `reservas_salas_u13` y colección `reservas`, conservando el ajuste de DNS (`8.8.8.8`, `1.1.1.1`) en `src/config/base-datos.js`.

3. Verificar formato, lint, conexión y levantar el servidor:

```bash
npm run check
node --env-file=.env scripts/comprobar-conexion.js
node --env-file=.env src/index.js
```

Aplicación disponible en `http://localhost:3000`.

---

## 2. Arquitectura y contrato de rutas

Ambas entradas comparten la lectura y validación de criterios (`src/servicios/criterios-reservas.js`) y la consulta en base de datos (`servicio.buscar` en `src/servicios/reservas-mongo.js`), sin llamadas HTTP internas entre el controlador web y la API.

| Método y ruta | Respuesta | Descripción |
| :--- | :--- | :--- |
| `GET /reservas` | `200` HTML / `400` HTML | Listado web con formulario `GET`, conteo total, tarjetas y paginación conservando criterios mediante `URLSearchParams`. |
| `GET /api/reservas/consulta` | `200` JSON / `400` JSON | Consulta paginada con búsqueda, filtro y orden compartidos. Declarada antes de `/:id` en el router API. |
| `GET /api/reservas` | `200` JSON / `400` JSON | Contrato heredado (filtro exacto por `sala`, `orden`, `pagina`, `limite`). |
| `GET /api/reservas/:id` | `200` JSON / `400` / `404` | Detalle individual de una reserva (sin envoltorio de paginación). |
| Rutas CRUD web y API | Conservadas | Alta, detalle, edición completa (`PUT` y `/editar`), cambio parcial de estado (`PATCH` y `/estado`) y eliminación con confirmación (`DELETE` y `/eliminar`). |

### Formato de respuesta de `GET /api/reservas/consulta`

```json
{
  "datos": [],
  "pagina": 1,
  "limite": 2,
  "total": 0,
  "paginas": 0
}
```

Una consulta sin coincidencias (`total: 0`, `paginas: 0`) o una página válida fuera de los resultados disponibles responde `200` con `datos: []`, no `404`.

---

## 3. Criterios permitidos y búsqueda vs. filtro

| Criterio | Regla |
| :--- | :--- |
| `q` | Fragmento literal sobre `estudiante`; se aplica `trim()`; vacío significa todos; máximo 60 caracteres; ignora mayúsculas/minúsculas (`$options: "i"`), no tildes. |
| `sala` | Igualdad exacta después de `trim()`; vacío significa todas; máximo 80 caracteres; distingue mayúsculas y tildes. |
| `orden` | `estudiante` (predeterminado), `personas-asc` o `personas-desc`, siempre con desempate estable por `_id: 1`. Si llega vacío o inventado se rechaza con `400`. |
| `pagina` | Entero entre `1` y `1000` (predeterminado `1`). |
| `limite` | Entero entre `1` y `20` (predeterminado `2`). |

Se rechazan con `400` (código interno `ENTRADA_INVALIDA`) las claves desconocidas, los parámetros repetidos (no textuales) y los valores fuera de rango.

### Diferencia entre búsqueda (`q`) y filtro (`sala`)

* **Búsqueda (`q`):** busca coincidencias parciales dentro del nombre del estudiante mediante `$regex` en MongoDB. Antes de construir la consulta, `escaparTexto` protege los metacaracteres (`\ ^ $ . * + ? ( ) [ ] { } |`) para que signos como `+`, `[` o `.*` se interpreten como texto literal y no como operadores de expresión regular.
* **Filtro (`sala`):** exige igualdad exacta del campo completo tras quitar espacios en los extremos. Si ambos criterios están presentes, se combinan en el mismo objeto de filtro (deben cumplirse ambas condiciones a la vez).
* **Orden y paginación:** ordenar cambia la posición de los resultados sin modificar los documentos, y paginar solicita solo una porción (`skip((pagina - 1) * limite)` + `limit(limite)`) sobre el conjunto ya filtrado y contado con `countDocuments(filtro)`.

---

## 4. Datos de práctica cargados

Se cargaron seis reservas base en `reservas_salas_u13` desde `/reservas/nueva` (todas con estado inicial `pendiente`):

| Estudiante | Email | Sala | Fecha | Turno | Personas | ID en MongoDB |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| Ana Alba | `ana.alba@example.com` | Sala Norte | 2026-06-20 | Mañana | 1 | `6b1b27f35d667c8b226f699d` |
| Ana Berta | `ana.berta@example.com` | Sala Norte | 2026-06-25 | Mañana | 2 | `6b1b280f5d667c8b226f699e` |
| Ana Clara | `ana.clara@example.com` | Sala Norte | 2026-06-30 | Mañana | 3 | `6b1b282e5d667c8b226f699f` |
| Ana Diana | `ana.diana@example.com` | Sala Sur | 2026-07-02 | Tarde | 4 | `6b1b285c5d667c8b226f69a0` |
| Bruno Ejemplo | `bruno@example.com` | Sala Norte | 2026-07-10 | Mañana | 2 | `6b1b28795d667c8b226f69a1` |
| Carla (A+B) | `carla@example.com` | Sala Sur | 2026-07-05 | Tarde | 1 | `6b1b28965d667c8b226f69a2` |

---

## 5. Pruebas realizadas (Navegador y Postman)

Se probó desde el navegador en `http://localhost:3000/reservas` y desde Postman (colección **tp 13**, `GET http://localhost:3000/api/reservas/consulta`, `Body: none`, criterios en `Params`).

| Caso probado | URL / Parámetros | Estado | Resultado verificado |
| :--- | :--- | :---: | :--- |
| Listado sin parámetros | `/api/reservas/consulta` y `/reservas` | `200` | `total: 6`, `pagina: 1`, `limite: 2`, `paginas: 3`; 2 fichas (`Ana Alba` y `Ana Berta`). |
| Misma consulta en web y API (pág. 1) | `?q=ana&sala=Sala%20Norte&orden=personas-asc&pagina=1&limite=2` | `200` | `total: 3`, `paginas: 2`; devuelve `Ana Alba` (`...699d`, 1) y `Ana Berta` (`...699e`, 2) en ambas entradas. |
| Página siguiente con criterios conservados | `?q=ana&sala=Sala%20Norte&orden=personas-asc&pagina=2&limite=2` | `200` | Devuelve solo `Ana Clara` (`...699f`, 3) con mismo `total: 3` y `paginas: 2`. En web el formulario y los enlaces conservan `q`, `sala`, `orden` y `limite`. |
| Nueva búsqueda desde pág. 2 y limpiar | Enviar nueva búsqueda en `/reservas` y luego `Limpiar criterios` | `200` | Al enviar un criterio nuevo desde página 2 vuelve a página 1 (el formulario no envía `pagina`). Limpiar retorna a `/reservas` con `total: 6` y `limite: 2`. |
| Búsqueda literal con signos (`A+B`) | `/api/reservas/consulta?q=A%2BB` y `q=A+B` en formulario web | `200` | `total: 1`, `paginas: 1`; devuelve únicamente a `Carla (A+B)` (`...69a2`). |
| Signos especiales protegidos (`[` y `.*`) | `?q=[` y `?q=.*` | `200` | `datos: []`, `total: 0`, `paginas: 0`, sin error de expresión regular ni coincidencias generales. |
| Sin coincidencias | `?q=ZZZ` y `?sala=Inexistente` | `200` | `datos: []`, `total: 0`, `paginas: 0`. La web muestra `No hay coincidencias para estos criterios.` conservando el formulario. |
| Página fuera de rango | `?q=ana&sala=Sala%20Norte&pagina=3&limite=2` | `200` | `datos: []`, `total: 3`, `paginas: 2`. La web informa que la página no tiene resultados y ofrece `Volver a la primera página` conservando criterios. |
| `q` y `sala` vacíos | `?sala=&q=` | `200` | Sin restricciones por esos campos (`total: 6`, `paginas: 3`). |
| Errores de entrada y recuperación | `?pagina=0`, `?pagina=1.5`, `?limite=21`, `?orden=inventario`, `?orden=`, `?q=ana&q=bruno` y clave inválida (`orden ` con espacio) | `400` | API devuelve `{"error": "Revisa los datos enviados."}`; en web (`/reservas?pagina=0`) muestra vista de error `400`. Al quitar el parámetro inválido vuelve a responder `200`. |
| Continuidad de rutas API heredadas | `GET /api/reservas` y `GET /api/reservas/6b1b27f35d667c8b226f699d` | `200` | Ambas mantienen sus contratos anteriores (`/:id` devuelve el objeto directo de `Ana Alba`). |
| Continuidad del CRUD y reinicio | Alta de `diego` (`6b1b3f125d667c8b226f69a3`), edición a `3` personas, cambio parcial a `confirmada`, consulta API `200`, eliminación web y reconsulta `404`. Reinicio del servidor (`Ctrl+C`) y nuevo `GET /api/reservas/consulta`. | `200` / `404` | Todas las operaciones reflejaron sus cambios en web y API; tras borrar la reserva de prueba y reiniciar, persisten exactamente las 6 reservas base. |
