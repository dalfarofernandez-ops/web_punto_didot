# Punto Didot WebApp --- Guía de continuidad y cierre

Actualizado: 13/12/2026

## 1. Objetivo e instrucciones para continuar

Proyecto final de DAM. Aplicación de librería y servicios editoriales. Continuar desde el código local actual, no desde una copia antigua del ZIP. Se ha elegido la opción B: cierre orientado a la presentación, no optimización indefinida. - Conservar diseño, identidad visual y funcionalidades existentes. - Priorizar seguridad, integridad de datos, funcionalidad y estabilidad. - Agrupar cambios y pruebas por módulo; evitar pruebas repetitivas. - Entregar código completo listo para copiar cuando sea viable; los enlaces de descarga JS han dado problemas. Para archivos grandes, admitir scripts de modificación con respaldo y comprobación previa. - Trabajar paso a paso, esperar resultados del usuario antes de dar una prueba por superada. - Reservar phpMyAdmin para comprobaciones de integridad; usar PowerShell para pruebas agrupadas. - No introducir funcionalidades nuevas salvo necesidad justificada. Indicar limitaciones y decisiones técnicas. - No solicitar secretos de .env ni publicar credenciales o tokens.

## 2. Entorno

Windows, PowerShell, VS Code, Live Server en http://127.0.0.1:5500; backend Express en http://localhost:3000. Carpeta backend: `C:\Users\dalfa\Desktop\David\DAM\Asignaturas\2º Ciclo\Proyecto final\backend`. MariaDB 10.4.32, base `puntodidot`, Node v24.21.0, npm 11.19.0. Dependencias conocidas: express 5.2.1, mysql2 3.24.4, bcrypt 6.0.0, jsonwebtoken 9.0.3, helmet 8.3.0, cors 2.8.6, express-rate-limit 8.7.4, multer 2.5.0, sharp 0.35.5, nodemailer 10.6.1, dotenv 18.0.3. Último npm audit conocido: 0 vulnerabilidades (no garantiza estado actual). Arranque: `node server.js`. Sintaxis: `node --check .\routes\libros.js`. Para scripts Node enviados por tubería desde PowerShell, configurar UTF-8:

``` powershell
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
```

## 3. Trabajo realizado

### Web pública

Se han trabajado las páginas de publicación, servicios, funcionamiento, tarifas, librería, blog, FAQ y contacto, preservando el diseño. Catálogo, filtros, búsqueda, fichas, carrito, pedidos, registro, login y dashboard ya existen. No confundir funcionalidad existente con auditoría integral cerrada. \### Contacto Revisión de desarrollo completada. HTML/CSS y hero coherentes con blog/FAQ; `contact-form.js` revisado. Validación de teléfono opcional y correo .co comprobada. `routes/contacto.js`, `server.js`, `services/email.js` y autenticación revisados. SQL parametrizado, privacidad estrictamente booleana, límite 5 solicitudes/15 min, rutas administrativas protegidas. Tabla `consultas_contacto` con estados pendiente/leida/respondida/archivada. Notificación de correo sin datos personales. Ethereal inicialmente falló EAUTH; nuevas credenciales solucionaron el problema. Envío confirmado; acceso admin sin token 401; límite 429 confirmado. Pendientes SMTP real si se despliega, reintentos y paginación administrativa según necesidad. \### Perfil Revisión de desarrollo completada; siete pruebas de seguridad superadas. CSS modular; `pages/login.css` compartido entre login, registro y perfil, estados disabled/focus/error/success. `styles.css` importa responsive al final y contiene `[hidden] {display:none!important;}`. Mantener diseño. \### Backend y seguridad Helmet, CORS limitado al frontend de desarrollo, JSON 100 KB, JWT, comprobación del usuario activo y rol real en BD. Se han trabajado índices, consultas SQL, paginación y portadas; comprobar código actual antes de extender las soluciones a otros módulos. \### Clasificador de errores `backend/utils/errores-db.js`: 30/30 pruebas unitarias, sin conexiones ni modificaciones de BD. Exportaciones usadas: `clasificarErrorDB`, `esErrorDisponibilidad`, `esErrorConcurrencia`. Clasificación con `estadoHttp`, `mensaje`, `codigo`. - 503: ECONNREFUSED, ECONNRESET, ECONNABORTED, ETIMEDOUT, EPIPE, EHOSTUNREACH, ENETUNREACH, EAI_AGAIN, PROTOCOL_CONNECTION_LOST, PROTOCOL_SEQUENCE_TIMEOUT, ER_CON_COUNT_ERROR, ER_SERVER_SHUTDOWN, ER_TOO_MANY_USER_CONNECTIONS, ER_USER_LIMIT_REACHED. - 409: ER_LOCK_DEADLOCK, ER_LOCK_WAIT_TIMEOUT, ER_DUP_ENTRY, ER_ROW_IS_REFERENCED_2. - 400: ER_NO_REFERENCED_ROW_2. - 500: errores internos, desconocidos o entradas inválidas. \### Autenticación `backend/middleware/auth.js` actualizado. Exporta `verificarToken`, `verificarAdmin`; `req.usuario = {id, rol}`. JWT HS256, ID numérico entero positivo hasta 2147483647, verificación JWT separada de SQL, rol y activo consultados en BD, no-store. 401 para token/usuario inválido, 403 para permisos, 503 para disponibilidad, 500 para errores internos. No cerrar sesión por 503. Cinco comprobaciones iniciales y 28/28 pruebas automatizadas correctas. 28 respuestas no-store y sin información privada; 14 intentos de consulta; 14 tokens/IDs inválidos rechazados antes de SQL; cero registros modificados. Recuperación con mismo token tras fallo simulado correcta. No se ha probado aún caída real de MariaDB ni conservación de sesión en todos los frontends.

## 4. Libros: punto exacto de continuación

Revisión estimada anteriormente: 68,18 % (orientativa). \### Bloque A --- Clasificación HTTP y disponibilidad `backend/routes/libros.js` actualizado mediante script: 21 cambios, sintaxis correcta, backend reiniciado, seis comprobaciones de regresión confirmadas por el usuario. Sin modificaciones de registros ni portadas durante el parche. Respaldo: `C:\Users\dalfa\puntodidot-libros-6ca44fea-9b0d-4873-8de2-09288eba3d6a.bak`. Cambios: importación del clasificador, helper `responderErrorDB`, helper `cerrarConexion`, cinco rutas de lectura, liberación del listado paginado, protección de portada ante INSERT incierto, clasificación de creación, validación de ID público, tratamiento de disponibilidad/concurrencia en edición y cambios de estado, no-store en escrituras administrativas. Ante INSERT incierto se conserva la portada y se devuelve 500 con aviso de comprobar catálogo e ISBN antes de repetir. No reintentar escrituras automáticamente. Puede quedar una portada huérfana; preferible a borrar una portada referenciada. Pruebas de lectura/regresión confirmadas; falta batería automatizada de escritura y errores del router. Revisar el parche real: la sintaxis correcta no demuestra que todos los helpers estén correctamente usados. Rutas a revisar: GET /, /admin, /admin/paginados, /:id, /:id/admin; POST /; PUT /:id; DELETE /:id; PATCH /:id/reactivar. \### Bloque B --- Siguiente tarea inmediata Solicitar/abrir las versiones locales actuales de `backend/routes/libros.js` y `admin/js/admin-libros.js` (confirmar ruta real del frontend). No usar la versión anterior al parche. Problema: formulario abierto con stock 100, pedido reduce a 98, guardado antiguo podría devolverlo a 100. FOR UPDATE no basta para detectar datos obsoletos. Solución prevista: concurrencia optimista combinada con bloqueo transaccional. Elegir referencia/versionado tras inspeccionar esquema y código; debe cubrir cambios de stock realizados por pedidos y otros escritores, no solo edición administrativa. Si se usa versión, garantizar que todos los escritores relevantes la actualicen; si se usa comparación de estado, hacerla dentro de la transacción con bloqueo. Enviar referencia original desde frontend, rechazar conflictos con 409, mostrar aviso y permitir recarga sin reintento automático. No cambiar HTML/CSS salvo necesidad. Pruebas agrupadas: edición normal, cambio voluntario de stock, pedido durante edición, dos administradores, conflicto con portada nueva y limpieza segura, recarga y guardado correcto. Revisar rollback y liberación de conexiones. Usar datos de prueba y restaurarlos de forma controlada. \### Bloque C --- Portadas y recursos Comprobar limpieza de portadas nuevas rechazadas, conservar portadas referenciadas ante COMMIT/INSERT incierto, eliminar antigua solo tras éxito confirmado y comprobar referencias, liberar o descartar conexiones correctamente. Evitar recuperación avanzada automática de huérfanos en esta entrega. \### Bloque D --- Cierre de Libros Batería conjunta de CRUD, permisos, validaciones, 400/401/403/409/500/503 según caso, stock, portadas, transacciones, recuperación y regresión de catálogo. No repetir las 30 pruebas del clasificador ni las 28 de auth salvo cambios que lo justifiquen. Verificar integridad final. Revisar tratamiento frontend de 503 sin pérdida de sesión.

## 5. Hoja de ruta pendiente (opción B)

  -------------------------------------------------------------------------------------------------------------------------------------
  Módulo                  Prioridades                                                                           Estimación anterior
  ----------------------- ------------------------------------------------------------------------------------- -----------------------
  Libros                  Bloques B/C/D y pruebas pendientes A                                                  4--6 h

  Autores                 CRUD, validaciones, permisos, dependencias, errores                                   2--3 h

  Categorías              CRUD, duplicados, dependencias, permisos                                              2--3 h

  Usuarios                Roles, activo, datos privados, contraseñas, permisos                                  3--4 h

  Pedidos                 Transacciones, stock, estados, totales calculados en servidor, propiedad y permisos   4--6 h

  Consultas               Listado, estados, permisos, privacidad, paginación si necesaria                       2--3 h

  Seguridad integral      JWT, CORS, XSS, SQL, uploads, rate limits, errores, secretos                          3--5 h

  BD                      Integridad, FK, índices, stock, duplicados, datos de prueba                           2--3 h

  Regresión global        Flujos público, cliente y admin, recuperación, responsive                             3--4 h

  Limpieza                Código muerto, archivos de prueba, logs, respaldos fuera del proyecto                 1--2 h

  Entrega técnica         README, instalación, .env.example sin secretos, SQL, arranque y demostración          2--3 h
  -------------------------------------------------------------------------------------------------------------------------------------

La estimación global anterior fue 28--42 h y 75--80 % de preparación; la suma de las filas es 28--42 h. No es una medición ni se ha recalculado tras los últimos cambios. A cuatro horas/día: aproximadamente 7--11 días de trabajo. Memoria y defensa no incluidas.

## 6. Criterios para dar el proyecto por cerrado

-   Flujos principales de cliente y administrador correctos, sin errores relevantes.
-   Permisos verificados en servidor, datos sensibles no expuestos, entradas validadas.
-   Stock y pedidos consistentes, transacciones seguras, portadas válidas.
-   Errores de disponibilidad tratados sin confundirlos con credenciales inválidas.
-   Pruebas finales agrupadas con resultados registrados y datos de prueba limpiados.
-   Instalación reproducible, configuración documentada, copia SQL adecuada y demo preparada.
-   Documentar limitaciones: SMTP de producción, pruebas de carga intensiva, recuperación avanzada de huérfanos y otras mejoras no imprescindibles se aplazan. La caída real del pool y la conservación de sesión deben comprobarse de forma controlada o quedar explícitamente documentadas como no verificadas.

## 7. Mensaje de arranque para otro chat o agente

Continúa Punto Didot siguiendo esta guía y la opción B. El backend está reiniciado y las seis comprobaciones posteriores al parche de Libros fueron correctas. Empieza por el bloque B: inspecciona el router de Libros actualizado y el JS administrativo, y el esquema/escritores de stock si es necesario. Propón una solución de concurrencia compatible con el código real, agrupa cambios y pruebas, conserva el diseño y no repitas auditorías ya superadas. No des por verificadas pruebas que no se han ejecutado.

## 8. Alcance y fiabilidad de esta guía

Traspaso basado en el historial disponible y resultados comunicados por el usuario, no en una inspección nueva de toda la instalación local. Los porcentajes y tiempos son orientativos. Los nombres de archivos y rutas deben contrastarse con el proyecto actual. No sustituye el código fuente ni el registro completo de pruebas. Si hay discrepancias, prevalece el código local actualizado y los resultados reproducibles.
