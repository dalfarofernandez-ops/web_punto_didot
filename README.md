# Punto Didot

## 1. Descripción del proyecto

Punto Didot es una aplicación web orientada al sector editorial, desarrollada como proyecto final del Ciclo Formativo de Grado Superior en Desarrollo de Aplicaciones Multiplataforma (DAM).

La aplicación combina una plataforma de información sobre servicios editoriales con una librería en línea y un sistema de administración que permite gestionar los recursos de la plataforma.

## 2. Objetivos

Desarrollar una aplicación web funcional con arquitectura cliente-servidor.

Implementar una API REST conectada a una base de datos relacional.

Facilitar la consulta y adquisición de libros.

Gestionar usuarios, autores, categorías, libros, pedidos y consultas de contacto.

Implementar mecanismos de autenticación y autorización.

Garantizar la integridad de los pedidos y las existencias.

Aplicar buenas prácticas de desarrollo, seguridad y mantenimiento.

## 3. Tecnologías utilizadas

Frontend

HTML5.

CSS3.

JavaScript.

Diseño responsive.

Backend

Node.js.

Express.js.

MySQL.

mysql2.

JSON Web Token (JWT).

bcrypt.

dotenv.

CORS.

Helmet.

Express Rate Limit.

Multer.

Sharp.

Nodemailer (backend principal).

Ethereal Email (servicio SMTP de pruebas).

Herramientas de desarrollo

Visual Studio Code.

phpMyAdmin.

Git.

npm.

Live Server.

## 4. Funcionalidades

Área pública

Página de inicio.

Información sobre servicios editoriales.

Catálogo de libros.

Búsqueda y filtrado de libros.

Fichas individuales de libros.

Blog editorial.

Preguntas frecuentes.

Página de contacto con formulario conectado a MariaDB, validación de datos y confirmación de envío.

Información legal.

Área de clientes

Registro de usuarios.

Inicio de sesión.

Gestión del perfil.

Carrito de compra.

Tramitación de pedidos.

Confirmación de pedidos.

Consulta del historial de pedidos.

Consulta del detalle de cada pedido.

Panel de administración

Panel principal de administración.

Gestión de libros.

Gestión de autores.

Gestión de categorías.

Gestión de usuarios.

Gestión de pedidos.

Gestión de portadas de libros.

Gestión de consultas de contacto: listado, filtros, detalle y actualización de estados (pendiente, leída, respondida y archivada).

Notificaciones automáticas de nuevas consultas mediante SMTP, sin incluir los datos personales del remitente.

## 5. Arquitectura

El proyecto utiliza una arquitectura cliente-servidor organizada en tres capas:

Presentación: interfaz web desarrollada con HTML, CSS y JavaScript.

Lógica de negocio: API REST desarrollada con Node.js y Express.

Persistencia: base de datos relacional MariaDB, compatible con MySQL.

El backend principal incorpora un servicio independiente de correo (`backend/services/email.js`). Tras almacenar una consulta, inicia el envío asíncrono de la notificación. Un fallo SMTP no impide confirmar el almacenamiento.

El frontend se comunica con el backend mediante peticiones HTTP y el intercambio de información en formato JSON.

## 6. Estructura del proyecto

Ruta

Descripción

admin/

Panel de administración

assets/

Imágenes, logotipos y animaciones

backend/

Backend principal

backend-test/

Backend de pruebas

blog/

Artículos del blog

css/

Hojas de estilo

js/

Lógica del frontend

index.html

Página principal

.gitignore

Exclusiones del control de versiones

README.md

Documentación del proyecto

`database/schema.sql`: estructura de la base de datos.

`backend/services/email.js`: servicio SMTP.

`backend/routes/contacto.js`: API de contacto.

`admin/contacto.html` y `admin/js/admin-contacto.js`: gestión administrativa de consultas.

Los dos backends disponen de rutas, middleware de autenticación, configuración de conexión a MySQL y almacenamiento de portadas.

## 7. Entornos de trabajo

Configuración

Principal

Pruebas

Directorio

backend

backend-test

Puerto HTTP

3000

3001

Base de datos

puntodidot

puntodidot_test

Puerto MySQL

3306

3306

La separación de entornos permite realizar pruebas sin alterar los datos de la base de datos principal. El sistema de contacto y correo está implementado actualmente en el backend principal; no se ha trasladado al backend de pruebas.

## 8. Requisitos previos

Para ejecutar el proyecto es necesario disponer de:

Node.js y npm.

Servidor MariaDB o MySQL compatible.

Las bases de datos correspondientes.

Variables de entorno correctamente configuradas.

Un navegador web.

Visual Studio Code con Live Server, o un servidor web equivalente correctamente configurado.

## 9. Instalación y ejecución

Backend principal

Desde la raíz del proyecto:

```powershell
cd backend
npm install
npm start
```

El servidor principal estará disponible en:

http://localhost:3000

Backend de pruebas

Desde la raíz del proyecto, en una terminal independiente:

```powershell
cd backend-test
npm install
npm start
```

El servidor de pruebas estará disponible en:

http://localhost:3001

Frontend

Abrir el archivo index.html mediante Live Server.

Dirección utilizada durante el desarrollo:

http://127.0.0.1:5500

## 10. Configuración de la base de datos

El entorno local utiliza MariaDB 10.4.32 y el controlador mysql2. En la instalación actual de Windows, MariaDB se ejecuta mediante el servicio automático `MariaDB_PuntoDidot` en el puerto 3306. Para phpMyAdmin se inicia Apache desde XAMPP, pero no se inicia MySQL desde su panel, ya que el servicio independiente utiliza la configuración recuperada.

Se dispone de dos bases de datos independientes:

puntodidot: entorno principal.

puntodidot_test: entorno de pruebas.

### 10.1. Instalación de la estructura

El archivo database/schema.sql contiene la estructura de la base de datos, incluyendo las diez tablas, claves primarias, claves foráneas, índices y restricciones.

Para realizar una instalación nueva:

Acceder a phpMyAdmin.

Crear una base de datos vacía llamada puntodidot.

Seleccionar la base de datos creada.

Acceder a la pestaña Importar.

Seleccionar el archivo database/schema.sql.

Ejecutar la importación.

Repetir el procedimiento con una base de datos vacía llamada puntodidot_test si se desea utilizar el entorno de pruebas.

La tabla `consultas_contacto` almacena las consultas, el consentimiento de privacidad, el estado y las fechas de creación y actualización. Incluye índices de estado y fecha y una restricción de aceptación de privacidad.

El esquema actualizado incluye las tablas, relaciones, índices y campos añadidos durante el desarrollo. Antes de instalar el proyecto en otro equipo se recomienda probar la importación en una base de datos vacía.

El archivo SQL contiene únicamente la estructura, sin registros de usuarios, libros, pedidos ni otros datos privados.

Tras la instalación será necesario incorporar datos iniciales y configurar una cuenta de administración para utilizar todas las funcionalidades.

No se debe importar este archivo sobre una base de datos existente que contenga información.

### 10.2. Configuración de las variables de entorno

Cada backend dispone de una plantilla de configuración:

backend/.env.example

backend-test/.env.example

Para configurar cada entorno, se debe crear una copia de su correspondiente archivo .env.example con el nombre .env y establecer los valores adecuados.

Las variables utilizadas son:

Variable

Descripción

DB_HOST

Dirección del servidor MySQL

DB_USER

Usuario de MySQL

DB_PASSWORD

Contraseña de MySQL

DB_NAME

Nombre de la base de datos

DB_PORT

Puerto del servidor MySQL

JWT_SECRET

Clave secreta para la autenticación JWT

El backend principal requiere además las siguientes variables de correo:

| Variable | Descripción |
|---|---|
| `SMTP_HOST` | Servidor SMTP; `smtp.ethereal.email` en pruebas |
| `SMTP_PORT` | Puerto SMTP; `587` en pruebas |
| `SMTP_SECURE` | `false` para STARTTLS en el puerto 587 |
| `SMTP_USER` | Usuario SMTP ficticio |
| `SMTP_PASS` | Contraseña SMTP |
| `MAIL_FROM` | Nombre y dirección del remitente |
| `MAIL_TO` | Dirección ficticia destinataria |

Crear una cuenta de pruebas en https://ethereal.email/ y configurar sus credenciales en `backend/.env`. No utilizar el correo oficial hasta autorizar su activación. El servicio exige TLS.

Para verificar la conexión desde `backend`:

```powershell
node -e "require('dotenv').config(); require('./services/email').verificarConexionSMTP().then(() => console.log('Conexion SMTP correcta')).catch(error => console.error(error.code || error.name))"
```

Se recomienda utilizar claves JWT independientes, aleatorias y seguras para cada entorno.

### 10.3. Protección de la información privada

Los archivos .env reales están excluidos del repositorio Git.

Las plantillas .env.example contienen únicamente valores orientativos y no incluyen credenciales reales.

Las copias de seguridad completas de las bases de datos se almacenan fuera del repositorio para proteger la información privada.

El archivo schema.sql está destinado exclusivamente a facilitar nuevas instalaciones del proyecto.

## 11. Seguridad

La aplicación incorpora los siguientes mecanismos de seguridad:

Autenticación mediante JWT.

Hash de contraseñas mediante bcrypt.

Autorización basada en roles.

Protección de rutas privadas.

Validación de datos en el servidor.

Consultas parametrizadas a la base de datos.

Configuración de CORS.

Gestión de cabeceras de seguridad mediante Helmet.

Limitación de peticiones mediante Express Rate Limit.

Uso de variables de entorno para información privada.

Seguridad de los pedidos

El proceso de creación de pedidos incorpora:

Verificación de la identidad del usuario.

Comprobación del rol de cliente.

Validación de los productos y cantidades.

Comprobación de existencias.

Obtención de los precios desde la base de datos.

Cálculo del importe en el servidor.

Transacciones MySQL.

Bloqueo de registros durante operaciones críticas.

Actualización controlada de existencias.

Reversión de operaciones ante errores.

Estas medidas contribuyen a mantener la integridad de los datos y evitar inconsistencias durante la creación de pedidos.

### Seguridad y API de contacto

El formulario valida campos obligatorios, formato del correo, longitudes y aceptación de privacidad. La ruta pública limita los envíos a cinco peticiones por cada quince minutos. Las rutas administrativas requieren JWT válido y rol administrador. Las respuestas administrativas correctas incluyen `Cache-Control: no-store`.

| Método | Ruta | Acceso |
|---|---|---|
| POST | `/api/contacto` | Público |
| GET | `/api/contacto/admin` | Administrador; filtro opcional `?estado=...` |
| GET | `/api/contacto/admin/:id` | Administrador |
| PATCH | `/api/contacto/admin/:id/estado` | Administrador; cuerpo JSON con `estado` |

La notificación contiene la referencia, fecha de notificación y estado inicial, no el nombre, correo ni mensaje del visitante.

## 12. Pruebas realizadas

Durante el desarrollo se han realizado pruebas de:

Conexión con MySQL.

Funcionamiento de la API REST.

Autenticación y autorización.

Visualización del catálogo.

Gestión del carrito.

Creación y consulta de pedidos.

Validación de cantidades y precios.

Control de existencias.

Prevención de ventas por encima del stock disponible.

Integridad de los datos.

Funcionamiento del panel de administración.

También se han comprobado el envío del formulario, el rechazo de datos inválidos, la limitación de peticiones, los permisos administrativos, los filtros, el detalle, la persistencia de estados y la interfaz responsive. Se ha verificado la conexión SMTP, el envío y recepción en Ethereal, y el almacenamiento de una consulta pese a un fallo SMTP simulado.

Las pruebas de seguridad de pedidos se han realizado principalmente en el entorno de pruebas antes de incorporar los cambios validados al backend principal.

## 13. Control de versiones

El proyecto utiliza Git para gestionar el historial de cambios.

Rama principal: main.

Primera versión estable: 24 de noviembre de 2026.

Identificador del primer commit: 0e5ef3f.

Se excluyen del repositorio:

Archivos .env.

Directorios node_modules.

Directorios de copias de seguridad.

## 14. Copias de seguridad

Se mantienen copias de seguridad del código y exportaciones SQL de las bases de datos fuera del repositorio Git.

Las exportaciones de MySQL pueden contener usuarios, pedidos, consultas y otros datos de prueba, por lo que deben conservarse con acceso restringido y no publicarse en GitHub. Después de cambios relevantes en la aplicación o en los datos, se recomienda generar una nueva exportación.

## 15. Estado del proyecto

La aplicación dispone de un frontend funcional, un backend principal, un entorno independiente de pruebas, una base de datos relacional y un panel de administración.

El proyecto se encuentra en la fase final de documentación y preparación para su entrega. El formulario y la gestión administrativa de consultas funcionan en el backend principal. Las notificaciones utilizan Ethereal, no el buzón oficial.

Limitaciones actuales: no existe una cola persistente ni reintentos automáticos de correo; marcar una consulta como respondida no envía una respuesta al visitante. La importación en una instalación externa debe comprobarse antes de entregar el proyecto a terceros. La revisión de dependencias de producción se ha realizado mediante `npm audit --omit=dev`, con cero vulnerabilidades en los dos backends. Las pruebas realizadas no constituyen una auditoría exhaustiva de seguridad.

## 16. Contexto académico

Proyecto: Punto Didot.

Titulación: Desarrollo de Aplicaciones Multiplataforma (DAM).

Tipo: Proyecto final de ciclo.

## 17. Puesta en marcha rápida

### Base de datos final para la entrega

La carpeta de entrega incluye la exportación completa de la base de datos con los datos ficticios actuales:

`../puntodidot_2026-12-16.sql`

Este archivo debe utilizarse cuando se quiera reproducir el proyecto con el catálogo, autores, usuarios y demás datos de prueba ya preparados. El archivo `database/schema.sql` contiene únicamente la estructura y debe utilizarse para crear un entorno vacío desde cero.

Para instalar la base de datos final:

1. Iniciar MariaDB o MySQL.
2. Crear una base de datos vacía llamada `puntodidot`.
3. Seleccionar la base de datos en phpMyAdmin.
4. Entrar en la pestaña **Importar**.
5. Seleccionar `puntodidot_2026-12-16.sql` desde la carpeta de entrega.
6. Ejecutar la importación y comprobar que aparecen las tablas y los datos.

La exportación contiene datos de prueba y debe mantenerse dentro de la entrega privada. No debe subirse a GitHub ni a GitHub Pages.

1. Instalar y arrancar MariaDB.
2. Crear la base de datos `puntodidot` e importar `puntodidot_2026-12-16.sql` para disponer de los datos de entrega.
3. Copiar `backend/.env.example` como `backend/.env` y completar sus valores con credenciales locales.
4. Instalar y arrancar el backend principal:

```powershell
cd backend
npm install
npm start
```

5. Abrir la raíz del proyecto con Live Server.
6. Acceder a `http://127.0.0.1:5500`.

No se deben subir ni compartir los archivos `.env`. Para una instalación reproducible se deben crear los datos iniciales y al menos una cuenta administradora mediante un procedimiento controlado.

## 18. Comprobaciones de cierre

Antes de entregar, comprobar:

- Que el backend arranca sin errores y escucha en el puerto 3000.
- Que el frontend carga mediante Live Server.
- Que no se incluyen archivos `.env`, tokens, contraseñas ni exportaciones privadas.
- Que `database/schema.sql` corresponde a la estructura que se desea entregar.
- Que los datos de prueba y las copias temporales se conservan fuera de la entrega final.
- Que las limitaciones indicadas en este documento se explican durante la presentación si procede.

## 19. Resultado de la revisión final de seguridad

- `npm audit --omit=dev` ha devuelto 0 vulnerabilidades en `backend`.
- `npm audit --omit=dev` ha devuelto 0 vulnerabilidades en `backend-test`.
- No se han encontrado credenciales ni claves privadas en los archivos versionables.
- Las cabeceras de seguridad de Helmet están activas en las respuestas del backend.

## 20. Publicación visual en GitHub Pages

El repositorio puede publicarse como sitio estático mediante GitHub Pages. Para activarlo, acceder a `Settings > Pages` en GitHub, seleccionar `Deploy from a branch`, elegir la rama `main` y la carpeta raíz (`/`).

La dirección prevista del sitio será:

`https://dalfarofernandez-ops.github.io/web_punto_didot/`

GitHub Pages permite mostrar las páginas HTML, estilos, imágenes, animaciones y contenidos informativos del proyecto. No ejecuta el backend Node.js ni la base de datos MariaDB. Por ello, las funciones de catálogo dinámico, inicio de sesión, carrito, pedidos, contacto y administración deben probarse en local siguiendo la puesta en marcha descrita en este documento.

Antes de publicar se debe comprobar que no se incluyen archivos `.env`, exportaciones privadas de bases de datos, tokens ni credenciales.
- Las rutas administrativas responden 401 sin token y 403 con un usuario sin permisos.
- La protección frente a XSS e inyección SQL ha sido comprobada.
- El limitador de inicio de sesión bloquea temporalmente los intentos excesivos con respuesta 429.

Año: 2026.
