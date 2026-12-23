# The Blast Beast — Web

![Angular](https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![SSR](https://img.shields.io/badge/SSR-Angular%20Universal-1F2937)
![Tailwind](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)

Frontend del portal de noticias de heavy metal **The Blast Beast**.

## Stack

| Capa | Tecnología |
|---|---|
| Framework | Angular 22 (standalone, signals, `OnPush`) |
| Renderizado | SSR por petición (`@angular/ssr`, `RenderMode.Server`) |
| Estilos | Tailwind CSS 4 con tokens propios |
| HTTP | `HttpClient` con `fetch`, proxy en desarrollo |
| Tests | Vitest + Angular TestBed |

## Rutas

| Ruta | Contenido |
|---|---|
| `/` | Portada: titular y secundarios sin repetidos, accesos a Noticias, Lanzamientos y Agenda, y hasta 6 últimas noticias únicas |
| `/articulos` | Noticias: todos los artículos publicados, sin filtro por categoría, 9 por página |
| `/lanzamientos` | Lanzamientos: tabla de vigentes (hoy en adelante) en escritorio y tarjetas en móvil, con desplegable de género («Todos» + 16 géneros), columna de tipo y paginación |
| `/articulos/:slug` | Detalle de la noticia |
| `/bandas/:slug` | Banda y sus noticias, con 9 noticias por página |
| `/agenda` | Agenda de conciertos con filtros por género, ciudad, banda y fecha |
| `/buscar?q=` | Búsqueda full-text |
| `/sobre` | Sobre el medio (prerenderizada) |
| `/contacto` | Contacto de la redacción (prerenderizada) |
| `/privacidad` | Política de privacidad (prerenderizada) |
| `/aviso-legal` | Titular, condiciones de uso y propiedad intelectual (prerenderizada) |
| `/previsualizacion/:token` | Previsualización privada de un artículo en cualquier estado, con aviso y `noindex,follow` (SSR) |
| `/admin/login` | Acceso a la redacción; tras entrar redirige a `/admin` o al `returnUrl` indicado |
| `/admin/invitar/:token` | Aceptación pública de la invitación de redactor (contraseña y confirmación); al aceptar inicia sesión y redirige a `/admin` |
| `/admin` | Resumen editorial: contadores y listas de hasta 5 artículos (borradores, en revisión, programados, sin portada y sin texto alternativo) y lanzamientos próximos; es la página de inicio tras el login |
| `/admin/articulos` | Listado de artículos con filtros por estado (incluido «En revisión»); el administrador ve todos y tiene acciones editoriales, el redactor solo ve «Mis artículos» |
| `/admin/articulos/nuevo` | Editor de artículo nuevo: el redactor crea borradores y puede guardarlos y enviarlos a revisión |
| `/admin/articulos/:id` | Editor con vista previa, autoguardado, clasificación manual, historial, flujo editorial, programación, enlace de previsualización y difusión en redes; el redactor solo edita sus borradores y el resto lo ve en solo lectura |
| `/admin/radar` | Radar editorial de lanzamientos: CRUD con desplegable de género (la vista pública es `/lanzamientos`); solo administradores |
| `/admin/agenda` | Sincronización con Ticketmaster, historial y curación de conciertos; solo administradores |
| `/admin/contactos` | Contactos de prensa con búsqueda, filtro y descarga CSV/Excel; solo administradores |
| `/admin/redactores` | Gestión de perfiles de redactor (edición, contraseña, estado y borrado) e invitaciones: alta sin contraseña, enlace manual copiable si no hay SMTP y revocación de pendientes; solo administradores |
| `/admin/auditoria` | Registro de auditoría con etiquetas legibles, código de acción y paginación de 20; solo administradores |
| `/admin/cuenta` | Cambio de contraseña del usuario autenticado |
| `**` | 404 real (status HTTP en SSR) |

Redirects heredados:

| Ruta anterior | Destino |
|---|---|
| `/categorias/lanzamientos` | `/lanzamientos` (convierte `page` 0-based en `pagina` 1-based y descarta `mes`) |
| Cualquier otra `/categorias/:slug` | `/articulos` conservando `page` y el resto de parámetros |
| `/radar` | `/lanzamientos` |
| `/categorias/*/feed.xml` | `/feed.xml` con `301` desde Caddy |

Cada ruta pública resuelve sus datos con un `ResolveFn` y los entrega al componente mediante
`withComponentInputBinding()`. Las páginas no piden datos en `ngOnInit`.

La **portada** (`/`) resuelve en paralelo hasta 5 destacados, 12 últimas noticias
(`size=12`, `sort=latest`), 3 lanzamientos vigentes y 3 próximos conciertos; cada petición
tolera fallos por separado para que un error no vacíe el resto. El componente reparte solo
artículos únicos por `id`: el titular (primer destacado o, si no hay, la noticia más
reciente), los secundarios sin repetir y hasta 6 tarjetas en «Últimas noticias» que excluyen
los ya mostrados arriba. Si todos los artículos recientes ya están en portada, la sección de
últimas se oculta. La cinta global «Última hora» mantiene los 5 primeros artículos recientes
sin deduplicar. Debajo, «Próximos lanzamientos» y «Próximos conciertos» adelantan hasta tres
elementos cada uno, en dos columnas desde `lg` (1024 px) y apilados en móvil y tablet, con
enlaces a `/lanzamientos` y `/agenda`. Los lanzamientos muestran fecha, tipo, artista,
título, género, sello, badge «Destacado» y «Escuchar ↗» solo si hay `listenUrl`; los
conciertos enlazan su título a `/agenda#<slug>` y muestran fecha, hora o «Hora por
confirmar», sala, ciudad, género y badges «Aplazado» o «Nueva fecha». Si no hay
lanzamientos ni conciertos, el bloque completo no se renderiza.

La cabecera mantiene la barra de secciones y el buscador de escritorio desde `md` (768 px);
por debajo usa el botón hamburguesa con buscador y enlaces. La cinta «Última hora» tiene
altura automática en móvil, un botón visible para pausar y reanudar (WCAG 2.2.2), mantiene
la pausa al pasar el ratón o al enfocar un enlace dentro de la cinta y desactiva la
animación y el control con `prefers-reduced-motion`.

Noticias (`/articulos`) reúne todos los artículos publicados sin filtrar por categoría: las
cuatro categorías base se conservan solo como etiquetas internas del editor y visuales en
tarjetas y detalle. Sus tarjetas y el detalle ya no enlazan a `/categorias/*`. Las etiquetas
del detalle enlazan a `/articulos?tag=<slug>`: el listado filtra por esa etiqueta (la API ya
aceptaba `tag`), adapta título, descripción, `h1` y canonical, muestra un chip «Etiqueta: X»
con «Quitar filtro», conserva la etiqueta al paginar y, si no hay resultados, ofrece un
estado vacío específico con «Ver todas las noticias». El botón «Suscribirse al feed» y el
RSS del pie copian al portapapeles la URL absoluta de `/feed.xml` con confirmación en una
región `role="status"`; si el navegador no permite copiar, muestran la URL para hacerlo a
mano.

Las navegaciones cliente muestran un **esqueleto de carga** cuando los resolvers tardan
más de 180 ms. La shell oculta el outlet, pinta una forma aproximada al destino (tarjetas,
tabla o artículo) y anuncia «Cargando la página» en una región `role="status"`; al terminar
la navegación devuelve el contenido. Las rutas `/admin` quedan fuera porque ya tienen sus
propios estados de carga, y la animación se desactiva con `prefers-reduced-motion`.

La **agenda de conciertos** (`/agenda`) está publicada con filtros por género, ciudad, banda
y fecha, y pagina de 6 en 6. La sincronización con Ticketmaster es opcional: sin
`TICKETMASTER_API_KEY` la API mantiene los conciertos demo del perfil `dev` y el panel
`/admin/agenda` permite gestionarlos.

La sección **Lanzamientos** (`/lanzamientos`) publica los lanzamientos vigentes: la API solo
devuelve los visibles con fecha de hoy o posterior en `Europe/Madrid`, por lo que un
lanzamiento desaparece del listado al pasar su día y deja sitio a los demás; el histórico se
conserva en `/admin/radar`. Desde `md` (768 px) se muestra la tabla de escritorio con fecha,
artista, título (con badge de destacado y notas), tipo, género, sello y enlace de escucha;
entre 768 y 1023 px las columnas y la tipografía se compactan para que la tabla quepa sin
scroll horizontal y «Escuchar» siga visible, y desde `lg` recupera el espaciado amplio. Por
debajo de `md` se muestran tarjetas equivalentes con esos mismos datos, también sin scroll
horizontal. El filtro de género es un desplegable con «Todos» por defecto y exactamente los
16 géneros del catálogo (`release.utils.ts`): Heavy Metal, Hard Rock, Power Metal, Metal
Progresivo, Metal Sinfónico, Thrash Metal, Death Metal, Black Metal, Doom Metal, Groove
Metal, Nu Metal, MetalCore, Metal Industrial, Folk Metal, Metal Gótico y GrindCore. No hay
filtro de formato: el tipo se conserva como etiqueta en la columna «Tipo» de la tabla. Incluye
paginación de 6 en 6 y estados vacío y fuera de rango. Los datos son editoriales: solo entran
fechas confirmadas por la banda, el sello o la promotora; no hay sincronización automática
con MusicBrainz.

El CRUD editorial (`/admin/radar`) usa un desplegable de género con «Sin género» o uno de
los 16 géneros del catálogo; la API valida el valor y rechaza con `400 GEN-001` cualquier
género desconocido.

El detalle de artículo incluye una barra de progreso de lectura, el tiempo estimado
(`readingMinutes`, oculto si es 0) en la cabecera y en las relacionadas, y las etiquetas
enlazadas al listado filtrado. Las tarjetas muestran también el tiempo de lectura en su
línea de metadatos. La sección «Compartir» ofrece el botón nativo solo tras hidratar si el
navegador expone `navigator.share`, «Copiar enlace» con aviso en `role="status"` (3 s) y
enlaces a WhatsApp, X y Facebook en pestaña nueva con `rel="noopener noreferrer"`; usa la
URL canónica del artículo o el origen público, ignora la cancelación del menú nativo y, si
falla la copia, muestra la URL. Las transiciones entre páginas usan la View Transitions API,
desactivadas con `prefers-reduced-motion`. El 404 mantiene el status real en SSR y añade
buscador y un botón de noticia aleatoria.

El panel (`/admin/**`) se renderiza en cliente (`RenderMode.Client`) y está protegido por
`adminGuard`. `AuthService` mantiene el access token en memoria y restaura la sesión con la
cookie de refresco; `authInterceptor` reintenta una vez tras refrescar.

### Roles del panel

`AuthService` expone `isAdmin` a partir del rol del usuario (`ADMIN` o `EDITOR`). La
navegación del panel tiene 8 enlaces para el administrador (Inicio, Artículos, Radar,
Agenda, Contactos, Redactores, Auditoría y Cuenta) y 3 para el redactor (Inicio, Mis
artículos y Cuenta); «Ver el portal ↗» queda fuera de la lista y junto al nombre se muestra
la etiqueta del rol en español («Administrador» o «Redactor»). `adminOnlyGuard` protege
`radar`, `agenda`, `contactos`, `redactores` y `auditoria`: si un redactor entra por URL
directa, le redirige a `/admin/articulos`.

- **Listado de artículos**: el administrador ve el título «Artículos» y todas las acciones
  (Publicar, Despublicar, Archivar, Eliminar), y puede filtrar por «En revisión». El
  redactor ve «Mis artículos», sin botones editoriales, con «Editar» en sus borradores y
  «Ver» en revisión, publicados y archivados. Los filtros, la búsqueda y la paginación son
  iguales para ambos.
- **Editor de artículo**: `isReadOnly` es `true` para un redactor cuando el artículo ya no
  es un borrador. En solo lectura el formulario queda deshabilitado, la cabecera pasa a
  «Ver artículo», la barra móvil ofrece «Volver a mis artículos» y se ocultan Publicar,
  Archivar, Despublicar, el panel de difusión (`#social-panel`), «Zona peligrosa», el botón
  «Redes» y «Restaurar»; los campos y acciones de portada también quedan deshabilitados u
  ocultos. Un redactor con un borrador o un artículo nuevo ve un aviso de que sus cambios se
  guardan como borrador; si el artículo está en revisión, el aviso indica que un
  administrador debe devolverlo a borrador para poder editarlo, y si está publicado o
  archivado, que un administrador debe reabrirlo. El autoguardado y todas las acciones de
  escritura tienen guardas en el componente y se bloquean mientras hay una operación en
  curso.
- **Redactores (`/admin/redactores`)**: listado con búsqueda, filtros de rol (por defecto
  `EDITOR`) y estado, y paginación de 20; edición inline, restablecer contraseña, desactivar
  (con confirmación) o reactivar y eliminar (con confirmación). El alta se hace por
  invitación (ver más abajo), sin escribir contraseña. En el perfil propio se ocultan
  Desactivar y Eliminar, y en los administradores se oculta Eliminar. Los estados de carga,
  error y aviso usan `role="alert"` y `role="status"`. Los mismos límites se aplican en la
  API: las acciones reservadas responden `403`.

### Flujo editorial, invitaciones, previsualización y auditoría

- **Invitaciones**: «+ Invitar redactor» despliega el formulario de nombre y correo (sin
  contraseña) y «Crear invitación» lo envía. Si la API la entregó por correo se confirma con
  «Invitación enviada por correo a …»; si la entrega es manual (sin SMTP o si falla el
  envío), se muestra «Invitación creada para …» con la URL `{origen}/admin/invitar/<token>`,
  botón para copiarla y aviso «Enlace copiado». Debajo, «Invitaciones pendientes» lista las
  invitaciones vigentes con su caducidad y acción de revocar. La persona invitada abre
  `/admin/invitar/:token`, ve su correo y caducidad, elige contraseña y la repite (12–200
  caracteres) y pulsa «Activar cuenta»: queda autenticada y entra en `/admin`. Un token
  inválido, caducado, ya aceptado o revocado muestra «Invitación no válida» sin filtrar
  datos.
- **Flujo borrador → revisión → publicado**: el redactor ve «Enviar a revisión» solo en sus
  borradores (incluido un artículo nuevo); al pulsarlo se guardan los cambios y la portada y
  después se llama a `submitReview`. Si el envío falla tras guardar, el artículo continúa en
  borrador y se muestra el error. Los artículos en revisión exigen contenido y portada
  listos. El administrador dispone de «Devolver a borrador» (en revisión), «Publicar»
  (desde borrador o revisión), «Despublicar» (desde publicado) y «Archivar» (si no está
  archivado).
- **Publicación programada**: el administrador ve «Programar» en artículos existentes en
  borrador o en revisión; elige fecha y hora futura y la acción llama directamente a
  `scheduleArticle` sin guardado previo. «Cancelar programación» aparece si hay fecha. El
  artículo programado queda en revisión hasta que se publica; la API publica los vencidos
  cada minuto y el panel muestra la fecha en `Europe/Madrid` con `formatDateTime`.
- **Enlace de previsualización**: en artículos existentes, administrador y autor pueden
  crear, regenerar o revocar un enlace privado que abre `/previsualizacion/:token` (SSR con
  aviso de previsualización y `noindex,follow`). Tras recargar, el editor solo muestra si hay
  un enlace activo y pide regenerarlo para copiar la URL. Un token inválido o revocado
  muestra «Enlace no disponible».
- **Resumen editorial (`/admin`)**: página de inicio tras el login. Muestra contadores y
  listas de hasta cinco artículos en «Borradores pendientes», «En revisión», «Programados
  próximamente», «Sin portada», «Sin texto alternativo» y «Lanzamientos próximos», con botón
  «Actualizar». El redactor solo ve sus artículos; los lanzamientos próximos son globales.
- **Auditoría (`/admin/auditoria`)**: listado paginado de 20 con etiqueta legible, código de
  acción, actor, entidad, resumen y fecha (`formatDateTime`), con «← Anterior» y
  «Siguiente →». Solo administradores.

El editor incluye un panel de **difusión en redes** que genera, bajo demanda, variantes
editables para X, Facebook, Instagram y WhatsApp. La API usa un proveedor compatible con
OpenAI si está configurado y, si no, una plantilla local; el panel indica el origen y permite
copiar o compartir cada texto. Nada se publica automáticamente: la revisión y la publicación
siguen siendo manuales.

## Desarrollo

Requisitos: Node 24 LTS.

```bash
npm ci
npm start
```

- Web: http://localhost:4200
- Las peticiones a `/api/*` se redirigen a `http://localhost:8080` (ver `proxy.conf.json`).
- La API debe estar levantada. Con el perfil `dev` carga el contenido de ejemplo.

## Build y SSR

```bash
npm run build
npm run serve:ssr:the-blast-beast-web
```

El servidor SSR escucha en `PORT` (4000 por defecto) y renderiza cada ruta por petición:
el contenido cambia con cada publicación. La excepción son `/sobre`, `/contacto`,
`/privacidad` y `/aviso-legal`, que se prerenderizan en build (`RenderMode.Prerender`)
porque no dependen de la API. El resto sigue en `RenderMode.Server`, incluidas la agenda
(`/agenda`) y la previsualización (`/previsualizacion/:token`), y el panel (`/admin/**`,
incluida la aceptación de invitaciones en `/admin/invitar/:token`) en `RenderMode.Client`.

| Variable | Uso |
|---|---|
| `API_BASE_URL` | URL absoluta de la API durante el SSR (por defecto `http://localhost:8080`) |
| `SITE_BASE_URL` | Origen público para canonical y Open Graph (por defecto `http://localhost:4000`) |
| `ALLOWED_HOSTS` | Hosts aceptados por el motor SSR, separados por comas |
| `PORT` | Puerto del servidor Express |

`SITE_BASE_URL` también se usa en **tiempo de build** para el canonical y Open Graph de las
cuatro páginas prerenderizadas. El `Dockerfile` acepta `ARG SITE_BASE_URL` y Compose lo pasa
como build arg; en producción debe apuntar al dominio real antes de construir la imagen.
La workflow de CI lo recibe de la variable de repositorio `SITE_BASE_URL` (por defecto
`https://theblastbeast.com`).

En el navegador las peticiones son same-origin contra el origen actual (`location.origin`,
p. ej. `http://localhost:8088/api/v1/...`) y las resuelve el proxy de desarrollo o Caddy.
La URL absoluta no cambia el destino, pero permite que la clave del *transfer cache* de
hidratación coincida con la que usó el SSR. `HTTP_TRANSFER_CACHE_ORIGIN_MAP` (solo en el
servidor) traduce el origen interno de la API al público.

El stack completo (API + web + PostgreSQL + Caddy) se levanta desde la raíz del workspace
con `docker compose up -d --build` y queda en http://localhost:8088.

## SEO

`SeoService` gestiona por ruta `<title>`, `description`, canonical, Open Graph, Twitter Card
y JSON-LD. La búsqueda, la agenda filtrada, los 404/410, la previsualización con token y la
aceptación de invitaciones llevan `noindex,follow` y no publican canonical. Ninguna de las
dos páginas nuevas entra en sitemap ni feed; `robots.txt` no cambia (sigue bloqueando solo
`/admin` y `/api/`, para que los buscadores puedan leer el `noindex` de la previsualización).

- Noticias (`/articulos`): título «Todas las noticias — The Blast Beast», canonical
  `/articulos` en la página 0 y `/articulos?page=N` en el resto. Con `?tag=<slug>`, el
  título y la descripción se adaptan a la etiqueta («Noticias sobre «Giras»»), el canonical
  conserva `tag` y `page` y el chip «Quitar filtro» vuelve al archivo completo.
- Lanzamientos (`/lanzamientos`): título «Lanzamientos de heavy metal — The Blast Beast» y
  canonical con `genero` y `pagina` (1-based) solo cuando están presentes. Con filtro de
  género, la descripción SEO usa la etiqueta canónica del catálogo.
- Agenda (`/agenda`): canonical solo sin filtros; con filtros de género, ciudad, banda o
  fecha sale con `noindex,follow`.
- Detalle de artículo: canonical propio; las páginas fuera de rango muestran un estado
  específico y un botón para volver a la primera página.

JSON-LD:

- Portada: `WebSite` + `Organization` con `SearchAction` a `/buscar?q=`.
- Detalle de artículo: `NewsArticle` con autor, sección, fechas e imagen.
- Noticias (`/articulos`): `BreadcrumbList` Inicio → Noticias.
- Detalle de artículo: `BreadcrumbList` Inicio → Noticias → titular.
- Lanzamientos (`/lanzamientos`): `BreadcrumbList` Inicio → Lanzamientos + `ItemList` de la página.
- Agenda (`/agenda`): `BreadcrumbList` Inicio → Agenda + `ItemList` con los conciertos de la
  página enlazados a `/agenda#slug`; no hay ficha de detalle ni JSON-LD `Event`.
- Banda: `BreadcrumbList`.

El `<head>` declara únicamente `/feed.xml` como feed global. El sitemap, robots y feed los
genera la API y Caddy los publica en la raíz del dominio; los antiguos
`/categorias/{slug}/feed.xml` responden `301` a `/feed.xml`.

Los estados 404 y 410 se devuelven de verdad en SSR con `RESPONSE_INIT`, no solo en el HTML.

## Tests y calidad

```bash
# Unitarios (Vitest + TestBed)
npm test -- --watch=false

# E2E, accesibilidad y Lighthouse contra el stack completo
docker compose -f docker-compose.e2e.yml up -d --build
npm run e2e
npm run lighthouse
```

**Unitarios** (33 ficheros, 169 tests): portada con contenido, estado vacío, fallback al
artículo más reciente, deduplicación entre titular, secundarios y últimas noticias, tope de
seis tarjetas y ocultación de la sección cuando todo está en portada, bloques de próximos
lanzamientos y próximos conciertos (hasta tres por bloque, fechas, tipos, géneros, sellos,
destacado, enlace de escucha, estados, enlace a `/agenda#<slug>`, ocultación si están vacíos
y tolerancia a fallos del resolver), shell de la aplicación
con el esqueleto de carga, servicio de
navegación (retardo, cancelación, variantes y exclusión de `/admin`), pie con enlaces y
copia del feed, cinta de última hora (bucle continuo y control de pausa/play), botón de
volver arriba, progreso de lectura, utilidades `formatReadingTime`, `formatSlugLabel` y
`formatDateTime` (fecha y hora en `Europe/Madrid`), listado de Noticias sin filtro por
categoría, botón de copiar el feed, filtrado por etiqueta (título, descripción, canonical,
chip, estado vacío y paginación que conserva `tag`), resolver que normaliza `tag` y lo
conserva en respuestas y errores, detalle con tiempo de lectura, etiquetas enlazadas,
compartir nativo, copia y enlaces sociales con URL canónica y avisos de error, Lanzamientos
(catálogo de 16 géneros, utilidades, resolver y página con tabla y tarjetas móviles
equivalentes sin ids duplicados, columna de tipo, desplegable de género con «Todos» por
defecto sin filtro de formato, paginación y estados), 404 con buscador y noticia aleatoria,
resolución de banda, agenda editorial con sincronización y curación, contactos de prensa,
`NameListInput`, `SeoService` (canonical, `noindex`, JSON-LD de artículo, `ItemList` de
agenda y Lanzamientos, migas y enlace de feed), interceptor de autenticación (Bearer solo en
endpoints privados), cambio de contraseña, `adminOnlyGuard` (permite a `ADMIN` y redirige a
`/admin/articulos` a un `EDITOR`), resumen editorial (contadores, secciones, alcance del
redactor, estados vacíos, error y «Actualizar»), auditoría (etiquetas legibles, paginación
de 20, estados vacío/error y «Actualizar»), invitaciones (aceptación pública con validación
de contraseña, error y `noindex`; en redactores: crear invitación, enlace manual, aviso de
envío por correo, copiar, revocar con confirmación y validaciones), página de redactores
(listado por rol, edición, activar/desactivar, restablecer contraseña, borrado y
protecciones del perfil propio y de administradores), listado de artículos por rol («Mis
artículos» sin acciones editoriales y «Editar»/«Ver» para el redactor; «Artículos» y todas
las acciones para el administrador), editor de artículo (programar y cancelar, devolver a
borrador, acciones por estado, envío a revisión del redactor con guardado y portada,
conservación del borrador si falla el envío, solo lectura en revisión y publicado, enlace de
previsualización con crear/copiar/regenerar/revocar y bloqueo durante operaciones) y página
y resolver de previsualización pública (`noindex,follow`, «Enlace no disponible» y estados
HTTP).

**E2E** (Playwright, 46 tests) sobre Caddy + SSR + API + PostgreSQL en
`http://localhost:8088`. Playwright usa dos proyectos Chromium: `chromium` (escritorio, 42
tests) y `mobile-chromium` (dispositivo Pixel 7, 4 pruebas de `e2e/mobile.spec.ts`);
`npm run e2e` ejecuta ambos y no necesita WebKit.

| Spec | Tests | Contenido |
|---|---|---|
| `e2e/public.spec.ts` | 19 | Portada y navegación (Inicio · Noticias · Lanzamientos · Agenda), portada sin artículos repetidos entre titular, secundarios y últimas (con un máximo de seis tarjetas en últimas), bloques de portada con 3 próximos lanzamientos y 3 próximos conciertos, sus enlaces a `/lanzamientos` y `/agenda` y salto a `/agenda#<slug>`, cinta con pausa/play, pausa en hover/focus y `prefers-reduced-motion`, volver arriba, detalle con tiempo de lectura, etiquetas enlazadas, bandas, enlaces a WhatsApp/X/Facebook, copia del enlace y menú nativo simulado, filtrado de Noticias por etiqueta (título, canonical, chip, «Quitar filtro», estado vacío y vuelta al archivo), Noticias con todos los artículos publicados y su categoría como etiqueta, esqueleto con una respuesta de API retrasada, redirects heredados y página fuera de rango, Lanzamientos (desplegable de género con «Todos» y 16 géneros, tabla con columna Tipo sin filtro de formato, estados, sin botón de calendario y paginación de tres páginas), cabecera y tabla de Lanzamientos sin scroll horizontal a 768 y 905 px, búsqueda, agenda sin contador ni botón de calendario y con paginación de tres páginas, 404 real y 404 con buscador/aleatorio, estáticas, sitemap/robots/feed global, copia de la URL del feed desde Noticias y el pie y `301` de feeds legados |
| `e2e/admin.spec.ts` | 8 | Login obligatorio y redirección a `/admin` con «Resumen editorial»; resumen editorial con contadores, listas, lanzamientos próximos y acceso a invitaciones y auditoría; ciclo crear→clasificar a mano→publicar→verificar→borrar; CRUD del radar con selector de género y aparición en la tabla pública de Lanzamientos; filtros; contactos de prensa; agenda editorial; y flujo completo de rol redactor con invitación: el administrador invita desde `/admin/redactores` y copia el enlace manual, el redactor lo acepta en `/admin/invitar/:token` con su contraseña y entra en `/admin`, crea un borrador con portada, genera el enlace de previsualización y comprueba `/previsualizacion/:token`, lo envía a revisión, el administrador programa y cancela la programación, lo devuelve a borrador, lo publica, el redactor lo ve en solo lectura y la API le responde `403` en publicar y en secciones de administración. Los tests que crean artículo, lanzamiento, invitación o perfil limpian en `finally` por la API de administración aunque fallen antes del borrado por la UI (`revokeTestInvitations` para las invitaciones pendientes) |
| `e2e/a11y.spec.ts` | 15 | axe WCAG 2.1 AA: 14 páginas públicas (incluidas Noticias, Noticias filtradas por etiqueta, Lanzamientos, invitación no válida y previsualización no disponible) y el login + panel autenticado con 7 páginas de administración (resumen editorial, listado, editor nuevo, radar, agenda, redactores y auditoría) |
| `e2e/mobile.spec.ts` | 4 | Proyecto móvil Pixel 7 (Chromium): portada con cabecera hamburguesa, buscador, bloques de próximos lanzamientos y conciertos apilados sin scroll horizontal, cinta sin recorte y pausa/play; Lanzamientos con tarjetas, filtro, paginación, sin scroll horizontal, ids únicos y axe; Agenda con calendario, filtros y paginación; detalle con lectura, etiquetas, compartir, relacionadas y cinta y salto a Noticias filtradas por etiqueta, también sin scroll horizontal |

**Accesibilidad**: `@axe-core/playwright` con `wcag2a`, `wcag2aa`, `wcag21a` y `wcag21aa`.
Criterio: cero violaciones.

**Lighthouse** (`lighthouserc.cjs`): móvil, 4 URLs (portada, Noticias, detalle y `/sobre`) y
5 pasadas por URL con mediana. Umbrales 0,90 rendimiento, 0,95 accesibilidad, 0,90 buenas
prácticas y 0,95 SEO. Informes en `reports/lighthouse/`. La CI ejecuta `npm run lighthouse`
sobre esas cuatro URLs con el stack limpio.

Mediana de la pasada local del 2026-12-23, tras la sección 6 y el arreglo del CLS (todas
las aserciones superadas, con CLS 0,0000 en las 20 pasadas):

| URL | Performance | A11y | Buenas prácticas | SEO |
|---|---|---|---|---|
| `/` | 0,95 | 1,00 | 1,00 | 1,00 |
| `/articulos` | 0,98 | 1,00 | 1,00 | 1,00 |
| `/articulos/metallica-anuncia-gira-europea-2027` | 0,93 | 1,00 | 1,00 | 1,00 |
| `/sobre` | 1,00 | 1,00 | 1,00 | 1,00 |

El detalle llegó a fallar en CI con un CLS de 0,231 (`performance` 0,83 de mediana): el CSS
crítico inline que genera Angular con Beasties (0.5.4, y también 0.5.7) serializa mal las
reglas `@property` de Tailwind 4 (`};@property`), el navegador solo registra la primera y
`--tw-border-style` queda sin definir; los bordes pasan de 0 a 1 px al aplicarse la hoja
completa asíncrona y empujan la sección del artículo 4 px. Para eliminar la discrepancia en
origen, `angular.json` fija en producción `optimization.styles.inlineCritical: false`
(manteniendo la minificación): la hoja completa se sirve como stylesheet normal y
render-blocking, no hay dos árboles de estilos y el CLS queda en 0. No se debilitó ningún
umbral. Con `inlineCritical` desactivado tampoco se emite el loader inline de Beasties, así
que la CSP de Caddy usa solo `script-src 'self'`.

| Variable | Uso |
|---|---|
| `E2E_BASE_URL` | Origen del stack para Playwright y Lighthouse (por defecto `http://localhost:8088`) |
| `CHROME_PATH` | Binario de Chrome que usa Lighthouse CI |

> En Windows, Lighthouse local debe usar el *headless shell* de Playwright
> (`%LOCALAPPDATA%\ms-playwright\chromium_headless_shell-*\chrome-headless-shell.exe`):
> Chrome completo añade una tarea de rasterización no atribuible que hunde el TBT. En CI
> Ubuntu se usa `/usr/bin/google-chrome` sin problema.

## Medios

La API genera variantes WebP `thumb` (480 px) y `hero` (1600 px). Las tarjetas y la
portada usan `thumb`; el detalle sirve `thumb` en móvil y `hero` en escritorio mediante
`<picture>`. El portal nunca descarga el original. En desarrollo, la API asigna portadas
de ejemplo (JPG de Wikimedia Commons con crédito y licencia) a las noticias del seed.

## Estructura

```
src/app/
├── core/
│   ├── api/           # modelos, ArticleApiService, AdminApiService, AuthService, problem.ts
│   ├── auth/          # adminGuard, adminOnlyGuard e interceptor
│   ├── seo/           # SeoService y SITE_URL
│   └── format.ts
├── features/
│   ├── admin/         # login, layout, dashboard, artículos, editor, radar, agenda, contactos, users (redactores), invitations, audit y cuenta
│   ├── agenda/        # agenda pública + resolver
│   ├── articles/      # tarjeta, Noticias, detalle, resolvers
│   ├── bands/         # ficha de banda + resolver
│   ├── home/          # portada + resolver
│   ├── preview/       # previsualización pública con token (/previsualizacion/:token) + resolver
│   ├── releases/      # Lanzamientos: tabla/tarjetas móviles, catálogo de géneros, utilidades y resolver
│   ├── search/        # búsqueda + resolver
│   ├── static/        # sobre, contacto, privacidad y aviso legal
│   └── not-found/
├── layout/            # header, footer, cinta, volver arriba, progreso de lectura y esqueleto de carga
├── app.config.ts      # providers de navegador
├── app.config.server.ts
├── app.routes.ts
└── app.routes.server.ts
```

## Convenciones

- Componentes standalone, sin NgModules.
- Estado con `signals`; RxJS solo para HTTP.
- `ChangeDetectionStrategy.OnPush` en todos los componentes.
- TypeScript estricto (`strict`, `strictTemplates`).
- Accesibilidad: HTML semántico, foco visible, enlace de salto al contenido.

## Roadmap

- [x] **M0** Fundaciones: Angular 22 + SSR, Tailwind, layout, integración con la API
- [x] **M1** Lectura: portada, Noticias, Lanzamientos, Agenda, detalle, bandas, búsqueda y SEO
- [x] **M2** Redacción: login, editor Markdown con autoguardado, clasificación manual y portada por artículo; invitaciones de redactor, flujo borrador → revisión → publicado con publicación programada, enlace de previsualización, auditoría y resumen editorial
- [x] **M3** SEO avanzado: sitemap, robots, RSS global, JSON-LD y prerender selectivo
- [x] **M4** Calidad: e2e, accesibilidad, presupuesto de rendimiento
- [ ] **M5** Producción: la imagen se publica en GHCR y se sirve detrás de Caddy con TLS;
  el despliegue real queda pendiente del VPS, el dominio, el correo y los datos legales

Mejora futura de seguridad (no implementada): autenticación en dos pasos (2FA) para los
perfiles de redacción y administración.

La hidratación incremental está desactivada (`withNoIncrementalHydration()`) porque la app
no usa `@defer` y así se evitan los scripts inline de event replay, incompatibles con la CSP
estricta de producción. El CSS crítico inline también está desactivado
(`optimization.styles.inlineCritical: false` en `angular.json`) por el fallo de serialización
de `@property` de Beasties; ver la sección de Lighthouse. Si se añaden bloques `@defer` o se
reactiva el CSS crítico, hay que revisar la CSP.

## Licencia

MIT
