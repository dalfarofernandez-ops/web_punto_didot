# Guion de presentación — Punto Didot

## 1. Duración recomendada

Entre 10 y 15 minutos, dejando tiempo para responder preguntas.

## 2. Introducción

Punto Didot es una aplicación web para una editorial que combina:

- Información sobre servicios editoriales.
- Catálogo y compra de libros.
- Gestión de usuarios y pedidos.
- Panel de administración.
- Formulario de contacto con gestión interna de consultas.

La aplicación utiliza un frontend HTML, CSS y JavaScript, una API REST con Node.js y Express, y una base de datos MariaDB.

## 3. Recorrido de la web pública

1. Mostrar la página de inicio y explicar la identidad visual.
2. Entrar en la librería.
3. Utilizar la búsqueda o los filtros.
4. Abrir la ficha de un libro.
5. Añadir un libro al carrito.
6. Mostrar el icono del carrito en la navegación.
7. Entrar en el carrito y volver a la librería mediante el botón disponible.

## 4. Recorrido del cliente

1. Iniciar sesión con una cuenta cliente.
2. Mostrar el perfil y el historial de pedidos.
3. Explicar que cada cliente solo puede consultar sus propios pedidos.
4. Mostrar el proceso de checkout sin necesidad de completar un pedido durante la presentación.

## 5. Recorrido del administrador

Mostrar brevemente las secciones del panel:

- Libros: catálogo, filtros, paginación y portadas.
- Autores: buscador, paginación y gestión de estado.
- Categorías: buscador, paginación y gestión de estado.
- Usuarios: alta, roles, edición y baja lógica.
- Pedidos: buscador, paginación, detalle y estados.
- Consultas: filtro, detalle y estados de contacto.

## 6. Demostración técnica

Explicar brevemente estos puntos:

- Las contraseñas se almacenan mediante `bcrypt`.
- La autenticación utiliza JWT.
- Las rutas administrativas comprueban token, usuario activo y rol en el servidor.
- Las consultas SQL son parametrizadas.
- Los totales y el stock de los pedidos se calculan y validan en el servidor.
- Las operaciones críticas de pedidos utilizan transacciones y bloqueos.
- Las portadas solo aceptan imágenes JPG o PNG.

## 7. Seguridad validada

Se pueden mencionar estas pruebas realizadas:

- 401 sin token y 403 con usuario cliente en rutas administrativas.
- Protección frente a XSS.
- Protección frente a inyección SQL.
- Límite de intentos de inicio de sesión con respuesta 429.
- `npm audit` sin vulnerabilidades conocidas.
- Cabeceras de seguridad activas mediante Helmet.
- Integridad de stock, pedidos, totales y relaciones de base de datos.

## 8. Limitaciones explicables

Si se pregunta por futuras mejoras:

- El correo utiliza Ethereal en el entorno de demostración.
- No existe una cola persistente ni reintentos automáticos de correo.
- Marcar una consulta como respondida no envía una respuesta automática al visitante.
- No se han realizado pruebas de carga intensiva.

Estas limitaciones están documentadas y no impiden demostrar el funcionamiento principal de la aplicación.

## 9. Cierre

Finalizar destacando que el proyecto integra frontend, backend, base de datos, autenticación, administración y validaciones de seguridad en una aplicación funcional y reproducible.
