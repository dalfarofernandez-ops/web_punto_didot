const express = require('express');
const router = express.Router();
const pool = require('../db');
const fs = require('node:fs/promises');

const {
    clasificarErrorDB,
    esErrorDisponibilidad,
    esErrorConcurrencia
} = require('../utils/errores-db');

const {
    verificarToken,
    verificarAdmin
} = require('../middleware/auth');

const {
    subirPortada,
    eliminarPortadaSubida,
    eliminarPortada,
    obtenerRutaPortada
} = require('../middleware/portadas');

// ==========================================================================
// CONSTANTES Y VALIDACIONES
// ==========================================================================

const LIMITES_LIBRO = Object.freeze({
    TITULO: 200,
    DESCRIPCION: 65535,
    PAGINAS: 100000,
    PRECIO: 99999999.99,
    STOCK: 2147483647,
    ID: 2147483647
});

const esIdValido = (valor) => {

    if (
        typeof valor !== 'string' &&
        typeof valor !== 'number'
    ) {
        return false;
    }

    if (!/^\d+$/.test(String(valor))) {
        return false;
    }

    const numero = Number(valor);

    return (
        Number.isSafeInteger(numero) &&
        numero > 0 &&
        numero <= LIMITES_LIBRO.ID
    );

};

const impedirCache = (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
};

const responderErrorDB = (
    res,
    error,
    mensaje
) => {

    const clasificacion = clasificarErrorDB(error);

    res.set('Cache-Control', 'no-store');

    if (clasificacion.estadoHttp === 503) {

        return res.status(503).json({
            error: clasificacion.mensaje
        });

    }

    if (esErrorConcurrencia(error)) {

        return res.status(409).json({
            error: clasificacion.mensaje
        });

    }

    return res.status(500).json({
        error: mensaje
    });

};

const cerrarConexion = (conexion, descartar) => {

    if (!conexion) {
        return;
    }

    try {

        if (descartar) {
            conexion.destroy();
        } else {
            conexion.release();
        }

    } catch (error) {

        console.error(
            'Error al cerrar conexion:',
            error.code || error.message
        );

        try {

            conexion.destroy();

        } catch (errorDestruccion) {

            console.error(
                'Error al descartar conexion:',
                errorDestruccion.code ||
                errorDestruccion.message
            );

        }

    }

};

const esFechaValida = (valor) => {

    if (
        typeof valor !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(valor)
    ) {
        return false;
    }

    const [anio, mes, dia] = valor.split('-').map(Number);

    if (
        anio < 1000 ||
        anio > 9999 ||
        mes < 1 ||
        mes > 12 ||
        dia < 1 ||
        dia > 31
    ) {
        return false;
    }

    const fecha = new Date(Date.UTC(anio, mes - 1, dia));

    return (
        fecha.getUTCFullYear() === anio &&
        fecha.getUTCMonth() === mes - 1 &&
        fecha.getUTCDate() === dia
    );

};

// ==========================================================================
// VALIDAR Y NORMALIZAR LOS DATOS DE UN LIBRO
// ==========================================================================

const validarDatosLibro = (
    datos,
    archivo,
    { portadaObligatoria = false } = {}
) => {

    if (
        !datos ||
        typeof datos !== 'object' ||
        Array.isArray(datos)
    ) {
        return {
            valido: false,
            error: 'Los datos del libro no son válidos'
        };
    }

    const {
        titulo,
        isbn,
        isbn_ebook,
        paginas,
        descripcion,
        precio,
        stock,
        fecha_publicacion,
        autor_id,
        categoria_id
    } = datos;

    // Título.

    if (
        typeof titulo !== 'string' ||
        !titulo.trim()
    ) {
        return {
            valido: false,
            error: 'El título es obligatorio'
        };
    }

    const tituloNormalizado = titulo.trim();

    if (tituloNormalizado.length > LIMITES_LIBRO.TITULO) {
        return {
            valido: false,
            error: 'El título no puede superar los 200 caracteres'
        };
    }

    // ISBN.

    if (
        typeof isbn !== 'string' ||
        !isbn.trim()
    ) {
        return {
            valido: false,
            error: 'El ISBN es obligatorio'
        };
    }

    const isbnNormalizado = isbn
        .trim()
        .replace(/[-\s]/g, '');

    if (!/^(?:\d{10}|\d{13})$/.test(isbnNormalizado)) {
        return {
            valido: false,
            error: 'El ISBN debe tener 10 o 13 dígitos'
        };
    }

    // ISBN del libro electrónico (opcional).

    const isbnEbookNormalizado =
        typeof isbn_ebook === 'string'
            ? isbn_ebook.trim().replace(/[-\s]/g, '')
            : '';

    if (
        isbnEbookNormalizado &&
        !/^(?:\d{10}|\d{13})$/.test(isbnEbookNormalizado)
    ) {
        return {
            valido: false,
            error: 'El ISBN e-book debe tener 10 o 13 dígitos'
        };
    }

    // Número de páginas (opcional para conservar libros existentes).

    const paginasTexto =
        typeof paginas === 'string'
            ? paginas.trim()
            : '';

    let paginasNumero = null;

    if (paginasTexto) {

        if (!/^\d+$/.test(paginasTexto)) {
            return {
                valido: false,
                error: 'El número de páginas debe ser un entero positivo'
            };
        }

        paginasNumero = Number(paginasTexto);

        if (
            !Number.isSafeInteger(paginasNumero) ||
            paginasNumero < 1 ||
            paginasNumero > LIMITES_LIBRO.PAGINAS
        ) {
            return {
                valido: false,
                error: 'El número de páginas está fuera del rango permitido'
            };
        }

    }

    // Descripción.

    if (
        typeof descripcion !== 'string' ||
        !descripcion.trim()
    ) {
        return {
            valido: false,
            error: 'La descripción es obligatoria'
        };
    }

    const descripcionNormalizada = descripcion.trim();

    if (
        Buffer.byteLength(descripcionNormalizada, 'utf8') >
        LIMITES_LIBRO.DESCRIPCION
    ) {
        return {
            valido: false,
            error: 'La descripción supera el tamaño máximo permitido'
        };
    }

    // Precio.

    if (
        typeof precio !== 'string' ||
        !/^\d+(?:\.\d{1,2})?$/.test(precio.trim())
    ) {
        return {
            valido: false,
            error: 'El precio debe ser un número válido con un máximo de dos decimales'
        };
    }

    const precioNumero = Number(precio.trim());

    if (
        !Number.isFinite(precioNumero) ||
        precioNumero < 0 ||
        precioNumero > LIMITES_LIBRO.PRECIO
    ) {
        return {
            valido: false,
            error: 'El precio está fuera del rango permitido'
        };
    }

    // Stock.

    if (
        typeof stock !== 'string' ||
        !/^\d+$/.test(stock.trim())
    ) {
        return {
            valido: false,
            error: 'El stock debe ser un número entero igual o superior a cero'
        };
    }

    const stockNumero = Number(stock.trim());

    if (
        !Number.isSafeInteger(stockNumero) ||
        stockNumero < 0 ||
        stockNumero > LIMITES_LIBRO.STOCK
    ) {
        return {
            valido: false,
            error: 'El stock está fuera del rango permitido'
        };
    }

    // Fecha de publicación.

    if (!esFechaValida(fecha_publicacion)) {
        return {
            valido: false,
            error: 'La fecha de publicación no es válida'
        };
    }

    // Autor.

    if (!esIdValido(autor_id)) {
        return {
            valido: false,
            error: 'El autor seleccionado no es válido'
        };
    }

    // Categoría.

    if (!esIdValido(categoria_id)) {
        return {
            valido: false,
            error: 'La categoría seleccionada no es válida'
        };
    }

    // Portada.

    if (portadaObligatoria && !archivo) {
        return {
            valido: false,
            error: 'La portada del libro es obligatoria'
        };
    }

    return {
        valido: true,
        datos: {
            titulo: tituloNormalizado,
            isbn: isbnNormalizado,
            isbn_ebook: isbnEbookNormalizado || null,
            paginas: paginasNumero,
            descripcion: descripcionNormalizada,
            precio: precioNumero,
            stock: stockNumero,
            fecha_publicacion,
            autor_id: Number(autor_id),
            categoria_id: Number(categoria_id)
        }
    };

};

// ==========================================================================
// OBTENER LIBROS DEL CATÁLOGO PÚBLICO
// ==========================================================================

router.get('/', async (req, res) => {

    try {

        const [rows] = await pool.query(`

            SELECT
                l.id,
                l.titulo,
                l.isbn,
                l.isbn_ebook,
                l.paginas,
                l.descripcion,
                l.precio,
                l.stock,
                l.portada,
                DATE_FORMAT(
                    l.fecha_publicacion,
                    '%Y-%m-%d'
                ) AS fecha_publicacion,
                l.autor_id,
                CONCAT(a.nombre, ' ', a.apellidos) AS autor,
                c.nombre AS categoria

            FROM libros l

            STRAIGHT_JOIN autores a
                ON a.id = l.autor_id

            STRAIGHT_JOIN categorias c
                ON c.id = l.categoria_id

            WHERE l.activo = 1

            ORDER BY l.id

        `);

        res.json(rows);

    } catch (error) {

        console.error('Error al obtener libros:', error);

        return responderErrorDB(res, error, 'No se han podido obtener los libros');

    }

});

// ==========================================================================
// OBTENER TODOS LOS LIBROS DESDE ADMINISTRACIÓN
// ==========================================================================

router.get(
    '/admin',
    impedirCache,
    verificarToken,
    verificarAdmin,
    async (req, res) => {

        try {

            const [rows] = await pool.query(`

                SELECT
                    l.id,
                    l.titulo,
                    l.isbn,
                    l.isbn_ebook,
                    l.paginas,
                    l.descripcion,
                    l.precio,
                    l.stock,
                    l.portada,
                    DATE_FORMAT(
                        l.fecha_publicacion,
                        '%Y-%m-%d'
                    ) AS fecha_publicacion,
                    l.activo,
                    l.autor_id,
                    l.categoria_id,
                    CONCAT(a.nombre, ' ', a.apellidos) AS autor,
                    c.nombre AS categoria

                FROM libros l

                STRAIGHT_JOIN autores a
                    ON a.id = l.autor_id

                STRAIGHT_JOIN categorias c
                    ON c.id = l.categoria_id

                ORDER BY l.id

            `);

            res.json(rows);

        } catch (error) {

            console.error(
                'Error al obtener libros para administración:',
                error
            );

            return responderErrorDB(res, error, 'No se han podido obtener los libros');

        }

    }
);

// ==========================================================================
// LISTADO ADMINISTRATIVO CON BÚSQUEDA, FILTROS Y PAGINACIÓN
// ==========================================================================

router.get(
    '/admin/paginados',
    impedirCache,
    verificarToken,
    verificarAdmin,
    async (req, res) => {

        let conexion;
        let transaccionIniciada = false;
        let descartarConexion = false;

        try {

            const {
                buscar = '',
                estado = 'todos',
                categoria = '',
                orden = 'recientes',
                page = '1',
                limit = '10'
            } = req.query;

            const parametros = [
                buscar,
                estado,
                categoria,
                orden,
                page,
                limit
            ];

            if (!parametros.every(
                valor => typeof valor === 'string'
            )) {
                return res.status(400).json({
                    error: 'Los parámetros de búsqueda no son válidos'
                });
            }

            const busqueda = buscar.trim();

            if (busqueda.length > 200) {
                return res.status(400).json({
                    error: 'La búsqueda no puede superar los 200 caracteres'
                });
            }

            const pagina = Number(page);
            const limite = Number(limit);

            if (
                !/^\d+$/.test(page) ||
                !Number.isSafeInteger(pagina) ||
                pagina < 1 ||
                pagina > 1000000
            ) {
                return res.status(400).json({
                    error: 'El número de página no es válido'
                });
            }

            if (!['10', '20', '50'].includes(limit)) {
                return res.status(400).json({
                    error: 'El límite debe ser de 10, 20 o 50 libros'
                });
            }

            if (!['todos', 'activos', 'baja'].includes(estado)) {
                return res.status(400).json({
                    error: 'El filtro de estado no es válido'
                });
            }

            if (
                categoria !== '' &&
                !esIdValido(categoria)
            ) {
                return res.status(400).json({
                    error: 'La categoría no es válida'
                });
            }

            // Ordenaciones permitidas.

            const ordenaciones = new Map([
                ['recientes', 'l.fecha_registro DESC, l.id DESC'],
                ['titulo', 'l.titulo ASC, l.id ASC'],
                ['titulo-desc', 'l.titulo DESC, l.id ASC'],
                ['precio', 'l.precio ASC, l.id ASC'],
                ['precio-desc', 'l.precio DESC, l.id ASC'],
                ['stock', 'l.stock ASC, l.id ASC'],
                ['stock-desc', 'l.stock DESC, l.id ASC']
            ]);

            if (!ordenaciones.has(orden)) {
                return res.status(400).json({
                    error: 'La ordenación no es válida'
                });
            }

            const condiciones = [];
            const valores = [];

            // Búsqueda literal y parametrizada.

            if (busqueda) {

                const textoSeguro = busqueda.replace(
                    /[!%_]/g,
                    caracter => `!${caracter}`
                );

                const patron = `%${textoSeguro}%`;

                condiciones.push(`
                    (
                        l.titulo LIKE ? ESCAPE '!'
                        OR l.isbn LIKE ? ESCAPE '!'
                        OR l.isbn_ebook LIKE ? ESCAPE '!'
                        OR CONCAT(
                            a.nombre,
                            ' ',
                            a.apellidos
                        ) LIKE ? ESCAPE '!'
                    )
                `);

                valores.push(patron, patron, patron, patron);

            }

            // Filtro por estado.

            if (estado === 'activos') {
                condiciones.push('l.activo = ?');
                valores.push(1);
            }

            if (estado === 'baja') {
                condiciones.push('l.activo = ?');
                valores.push(0);
            }

            // Filtro por categoría.

            if (categoria !== '') {
                condiciones.push('l.categoria_id = ?');
                valores.push(Number(categoria));
            }

            const where = condiciones.length
                ? `WHERE ${condiciones.join(' AND ')}`
                : '';

            const relaciones = `
                FROM libros l
                JOIN autores a
                    ON a.id = l.autor_id
                JOIN categorias c
                    ON c.id = l.categoria_id
            `;

            // NUEVO: transacción de lectura consistente.

            conexion = await pool.getConnection();

            try {

                await conexion.query(
                    'SET TRANSACTION ISOLATION LEVEL REPEATABLE READ'
                );

                await conexion.query(
                    'START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY'
                );

                transaccionIniciada = true;

            } catch (error) {

                descartarConexion = true;
                throw error;

            }

            const finalizarLectura = async () => {

                try {

                    await conexion.commit();
                    transaccionIniciada = false;

                } catch (error) {

                    descartarConexion = true;
                    throw error;

                }

            };

            // Obtener el número total de libros.

            const [conteo] = await conexion.execute(`

                SELECT COUNT(*) AS total

                ${relaciones}

                ${where}

            `, valores);

            const total = Number(conteo[0].total);

            // Evitar consultas innecesarias sin resultados.

            if (total === 0) {

                await finalizarLectura();

                return res.status(200).json({
                    libros: [],
                    paginacion: {
                        pagina: 1,
                        limite,
                        total: 0,
                        totalPaginas: 1,
                        desde: 0,
                        hasta: 0,
                        hayAnterior: false,
                        haySiguiente: false
                    }
                });

            }

            // Calcular la página válida.

            const totalPaginas = Math.max(
                1,
                Math.ceil(total / limite)
            );

            const paginaActual = Math.min(
                pagina,
                totalPaginas
            );

            const offset = (paginaActual - 1) * limite;

            // STRAIGHT_JOIN únicamente cuando está justificado.

            const usarStraightJoin =
                condiciones.length === 0 &&
                orden === 'recientes';

            const relacionesListado = usarStraightJoin
                ? `
                    FROM libros l
                    STRAIGHT_JOIN autores a
                        ON a.id = l.autor_id
                    STRAIGHT_JOIN categorias c
                        ON c.id = l.categoria_id
                `
                : relaciones;

            // NUEVO: recuperar únicamente los 10 campos necesarios.

            const [libros] = await conexion.execute(`

                SELECT
                    l.id,
                    l.titulo,
                    l.isbn,
                    l.isbn_ebook,
                    l.paginas,
                    LEFT(l.descripcion, 600) AS descripcion,
                    l.precio,
                    l.stock,
                    l.portada,
                    l.activo,
                    CONCAT(
                        a.nombre,
                        ' ',
                        a.apellidos
                    ) AS autor,
                    c.nombre AS categoria

                ${relacionesListado}

                ${where}

                ORDER BY ${ordenaciones.get(orden)}

                LIMIT ? OFFSET ?

            `, [
                ...valores,
                limite,
                offset
            ]);

            // Finalizar la transacción antes de responder.

            await finalizarLectura();

            return res.status(200).json({
                libros,
                paginacion: {
                    pagina: paginaActual,
                    limite,
                    total,
                    totalPaginas,
                    desde: libros.length > 0
                        ? offset + 1
                        : 0,
                    hasta: offset + libros.length,
                    hayAnterior: paginaActual > 1,
                    haySiguiente: paginaActual < totalPaginas
                }
            });

        } catch (error) {

            if (transaccionIniciada && conexion) {

                try {

                    await conexion.rollback();

                } catch (rollbackError) {

                    descartarConexion = true;

                    console.error(
                        'Error al revertir lectura:',
                        rollbackError.code || rollbackError.message
                    );

                }

            }

            if (error.fatal) {
                descartarConexion = true;
            }

            console.error(
                'Error al obtener libros paginados:',
                error.code || error.message
            );

            return responderErrorDB(res, error, 'No se han podido obtener los libros del catálogo');

        } finally {

            cerrarConexion(
                conexion,
                descartarConexion
            );

        }

    }
);

// ==========================================================================
// CREAR UN LIBRO
// ==========================================================================

router.post(
    '/',
    impedirCache,
    verificarToken,
    verificarAdmin,
    subirPortada,
    async (req, res) => {

        let libroCreado = false;
        let insertIntentado = false;

        try {

            const validacion = validarDatosLibro(
                req.body,
                req.file,
                {
                    portadaObligatoria: true
                }
            );

            if (!validacion.valido) {

                await eliminarPortadaSubida(req.file);

                return res.status(400).json({
                    error: validacion.error
                });

            }

            const {
                titulo,
                isbn,
                isbn_ebook,
                paginas,
                descripcion,
                precio,
                stock,
                fecha_publicacion,
                autor_id,
                categoria_id
            } = validacion.datos;

            // Comprobar autor y categoría en una sola consulta.

            const [relaciones] = await pool.execute(`

                SELECT
                    EXISTS (
                        SELECT 1
                        FROM autores
                        WHERE id = ?
                          AND activo = 1
                    ) AS autorValido,

                    EXISTS (
                        SELECT 1
                        FROM categorias
                        WHERE id = ?
                          AND activo = 1
                    ) AS categoriaValida

            `, [
                autor_id,
                categoria_id
            ]);

            if (
                Number(relaciones[0]?.autorValido) !== 1 ||
                Number(relaciones[0]?.categoriaValida) !== 1
            ) {

                await eliminarPortadaSubida(req.file);

                return res.status(400).json({
                    error: 'El autor o la categoría no existen o están inactivos'
                });

            }

            const portada =
                `/uploads/portadas/${req.file.filename}`;

            // NUEVO: la restricción UNIQUE garantiza el ISBN único.
            // Se elimina el SELECT independiente de comprobación.

            insertIntentado = true;

            const [resultado] = await pool.execute(`

                INSERT INTO libros (
                    titulo,
                    isbn,
                    isbn_ebook,
                    paginas,
                    descripcion,
                    precio,
                    stock,
                    portada,
                    fecha_publicacion,
                    autor_id,
                    categoria_id,
                    activo
                )

                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)

            `, [
                titulo,
                isbn,
                isbn_ebook,
                paginas,
                descripcion,
                precio,
                stock,
                portada,
                fecha_publicacion,
                autor_id,
                categoria_id
            ]);

            libroCreado = true;

            return res.status(201).json({
                mensaje: 'Libro creado correctamente',
                libroId: resultado.insertId
            });

        } catch (error) {

            const rechazoConfirmado = [

                'ER_DUP_ENTRY',
                'ER_NO_REFERENCED_ROW_2',
                'ER_LOCK_DEADLOCK',
                'ER_LOCK_WAIT_TIMEOUT'

            ].includes(error.code);

            const resultadoIncierto =

                insertIntentado &&
                !libroCreado &&
                !rechazoConfirmado;

            if (resultadoIncierto) {

                console.error(
                    'Resultado incierto al crear libro:',
                    {
                        portada: req.file?.filename,
                        codigo: error.code || 'DESCONOCIDO'
                    }
                );

                return res.status(500).json({

                    error: 'No se ha podido confirmar la creación del libro. Recarga el catálogo y comprueba el ISBN antes de volver a intentarlo.'

                });

            }

            if (!libroCreado) {
                await eliminarPortadaSubida(req.file);
            }

            if (error.code === 'ER_DUP_ENTRY') {
                return res.status(409).json({
                    error: 'Ya existe un libro con ese ISBN o ISBN e-book'
                });
            }

            if (error.code === 'ER_NO_REFERENCED_ROW_2') {
                return res.status(400).json({
                    error: 'El autor o la categoría no existen o están inactivos'
                });
            }

            console.error(
                'Error al crear el libro:',
                error.code || error.message
            );

            return responderErrorDB(
                res,
                error,
                'No se ha podido crear el libro'
            );

        }

    }
);

// ==========================================================================
// OBTENER UN LIBRO DESDE ADMINISTRACIÓN
// ==========================================================================

router.get(
    '/:id/admin',
    impedirCache,
    verificarToken,
    verificarAdmin,
    async (req, res) => {

        if (!esIdValido(req.params.id)) {
            return res.status(400).json({
                error: 'El identificador del libro no es válido'
            });
        }

        const libroId = Number(req.params.id);

        try {

            const [rows] = await pool.execute(`

                SELECT
                    l.id,
                    l.titulo,
                    l.isbn,
                    l.isbn_ebook,
                    l.paginas,
                    l.descripcion,
                    l.precio,
                    l.stock,
                    l.portada,
                    DATE_FORMAT(
                        l.fecha_publicacion,
                        '%Y-%m-%d'
                    ) AS fecha_publicacion,
                    l.activo,
                    l.autor_id,
                    l.categoria_id,
                    CONCAT(a.nombre, ' ', a.apellidos) AS autor,
                    c.nombre AS categoria

                FROM libros l

                JOIN autores a
                    ON a.id = l.autor_id

                JOIN categorias c
                    ON c.id = l.categoria_id

                WHERE l.id = ?

                LIMIT 1

            `, [libroId]);

            if (rows.length === 0) {
                return res.status(404).json({
                    error: 'Libro no encontrado'
                });
            }

            return res.json(rows[0]);

        } catch (error) {

            console.error(
                'Error al obtener el libro para administración:',
                error
            );

            return responderErrorDB(res, error, 'No se ha podido obtener el libro');

        }

    }
);

// ==========================================================================
// OBTENER UN LIBRO DEL CATÁLOGO PÚBLICO
// ==========================================================================

router.get('/:id', async (req, res) => {

    if (!esIdValido(req.params.id)) {
        return res.status(400).json({
            error: 'El identificador del libro no es válido'
        });
    }

    const libroId = Number(req.params.id);

    try {

        const [rows] = await pool.execute(`

            SELECT
                l.id,
                l.titulo,
                l.isbn,
                l.isbn_ebook,
                l.paginas,
                l.descripcion,
                l.precio,
                l.stock,
                l.portada,
                DATE_FORMAT(
                    l.fecha_publicacion,
                    '%Y-%m-%d'
                ) AS fecha_publicacion,
                l.autor_id,
                CONCAT(a.nombre, ' ', a.apellidos) AS autor,
                c.nombre AS categoria

            FROM libros l

            JOIN autores a
                ON a.id = l.autor_id

            JOIN categorias c
                ON c.id = l.categoria_id

            WHERE l.id = ?
              AND l.activo = 1

            LIMIT 1

        `, [libroId]);

        if (rows.length === 0) {
            return res.status(404).json({
                error: 'Libro no encontrado'
            });
        }

        return res.json(rows[0]);

    } catch (error) {

        console.error(
            'Error al obtener el libro:',
            error
        );

        return responderErrorDB(res, error, 'No se ha podido obtener el libro');

    }

});

// ==========================================================================
// EDITAR UN LIBRO
// ==========================================================================

router.put(
    '/:id',
    impedirCache,
    verificarToken,
    verificarAdmin,
    (req, res, next) => {

        res.set('Cache-Control', 'no-store');

        if (!esIdValido(req.params.id)) {
            return res.status(400).json({
                error: 'El identificador del libro no es válido'
            });
        }

        next();

    },
    subirPortada,
    async (req, res) => {

        const libroId = Number(req.params.id);

        let conexion = null;
        let transaccionIniciada = false;
        let commitIntentado = false;
        let actualizacionConfirmada = false;
        let descartarConexion = false;

        let portadaAnterior = null;
        let portadaFinal = null;

        let estadoRespuesta = 200;

        let cuerpoRespuesta = {
            mensaje: 'Libro actualizado correctamente'
        };

        const crearErrorControlado = (estado, mensaje) => {

            const error = new Error(mensaje);
            error.estadoHttp = estado;

            return error;

        };

        try {

            const validacion = validarDatosLibro(
                req.body,
                req.file,
                {
                    portadaObligatoria: false
                }
            );

            if (!validacion.valido) {
                throw crearErrorControlado(
                    400,
                    validacion.error
                );
            }

            const {
                titulo,
                isbn,
                isbn_ebook,
                paginas,
                descripcion,
                precio,
                stock,
                fecha_publicacion,
                autor_id,
                categoria_id
            } = validacion.datos;

            let instantaneaOriginal;

            try {

                instantaneaOriginal = JSON.parse(
                    req.body.original_libro
                );

            } catch (error) {

                throw crearErrorControlado(
                    400,
                    'La referencia original del libro no es válida'
                );

            }

            if (
                !instantaneaOriginal ||
                Number(instantaneaOriginal.id) !== libroId ||
                typeof instantaneaOriginal.titulo !== 'string' ||
                typeof instantaneaOriginal.isbn !== 'string' ||
                (
                    instantaneaOriginal.isbn_ebook !== null &&
                    typeof instantaneaOriginal.isbn_ebook !== 'string'
                ) ||
                (
                    instantaneaOriginal.paginas !== null &&
                    !Number.isSafeInteger(Number(instantaneaOriginal.paginas))
                ) ||
                typeof instantaneaOriginal.descripcion !== 'string' ||
                !Number.isFinite(Number(instantaneaOriginal.precio)) ||
                !/^\d+$/.test(String(instantaneaOriginal.stock)) ||
                typeof instantaneaOriginal.fecha_publicacion !== 'string' ||
                !esIdValido(instantaneaOriginal.autor_id) ||
                !esIdValido(instantaneaOriginal.categoria_id) ||
                ![0, 1].includes(Number(instantaneaOriginal.activo)) ||
                (
                    instantaneaOriginal.portada !== null &&
                    typeof instantaneaOriginal.portada !== 'string'
                )
            ) {

                throw crearErrorControlado(
                    400,
                    'La referencia original del libro no es válida'
                );

            }

            conexion = await pool.getConnection();

            try {

                await conexion.beginTransaction();

                transaccionIniciada = true;

            } catch (error) {

                descartarConexion = true;
                throw error;

            }

            // Obtener y bloquear el libro.

            const [librosActuales] = await conexion.execute(

                `SELECT
                    id,
                    titulo,
                    isbn,
                    isbn_ebook,
                    paginas,
                    descripcion,
                    precio,
                    stock,
                    portada,
                    DATE_FORMAT(
                        fecha_publicacion,
                        '%Y-%m-%d'
                    ) AS fecha_publicacion,
                    activo,
                    autor_id,
                    categoria_id
                 FROM libros
                 WHERE id = ?
                 FOR UPDATE`,

                [libroId]

            );

            if (librosActuales.length === 0) {
                throw crearErrorControlado(
                    404,
                    'Libro no encontrado'
                );
            }

            portadaAnterior = librosActuales[0].portada;

            const libroActual = librosActuales[0];
            const fechaActual = libroActual.fecha_publicacion
                ? new Date(libroActual.fecha_publicacion)
                    .toISOString()
                    .slice(0, 10)
                : '';
            const precioOriginal = Number(
                instantaneaOriginal.precio
            ).toFixed(2);
            const precioActual = Number(
                libroActual.precio
            ).toFixed(2);

            const conflicto =
                libroActual.titulo !== instantaneaOriginal.titulo ||
                libroActual.isbn !== instantaneaOriginal.isbn ||
                (libroActual.isbn_ebook ?? null) !== (instantaneaOriginal.isbn_ebook ?? null) ||
                Number(libroActual.paginas ?? 0) !== Number(instantaneaOriginal.paginas ?? 0) ||
                libroActual.descripcion !== instantaneaOriginal.descripcion ||
                precioActual !== precioOriginal ||
                Number(libroActual.stock) !== Number(instantaneaOriginal.stock) ||
                fechaActual !== instantaneaOriginal.fecha_publicacion ||
                Number(libroActual.autor_id) !== Number(instantaneaOriginal.autor_id) ||
                Number(libroActual.categoria_id) !== Number(instantaneaOriginal.categoria_id) ||
                Number(libroActual.activo) !== Number(instantaneaOriginal.activo) ||
                (libroActual.portada ?? null) !== (instantaneaOriginal.portada ?? null);

            if (conflicto) {

                throw crearErrorControlado(
                    409,
                    'El libro ha cambiado mientras lo editabas. Recarga sus datos antes de volver a guardarlo.'
                );

            }

            // Comprobar autor y categoría.

            const [relaciones] = await conexion.execute(`

                SELECT
                    EXISTS (
                        SELECT 1
                        FROM autores
                        WHERE id = ?
                          AND activo = 1
                    ) AS autorValido,

                    EXISTS (
                        SELECT 1
                        FROM categorias
                        WHERE id = ?
                          AND activo = 1
                    ) AS categoriaValida

            `, [
                autor_id,
                categoria_id
            ]);

            if (
                Number(relaciones[0]?.autorValido) !== 1 ||
                Number(relaciones[0]?.categoriaValida) !== 1
            ) {

                throw crearErrorControlado(
                    400,
                    'El autor o la categoría no existen o están inactivos'
                );

            }

            // Determinar la portada definitiva.

            portadaFinal = req.file
                ? `/uploads/portadas/${req.file.filename}`
                : portadaAnterior;

            // NUEVO: eliminar la consulta independiente de ISBN.
            // MariaDB rechazará los duplicados mediante UNIQUE.

            await conexion.execute(`

                UPDATE libros

                SET
                    titulo = ?,
                    isbn = ?,
                    isbn_ebook = ?,
                    paginas = ?,
                    descripcion = ?,
                    precio = ?,
                    stock = ?,
                    portada = ?,
                    fecha_publicacion = ?,
                    autor_id = ?,
                    categoria_id = ?

                WHERE id = ?

            `, [
                titulo,
                isbn,
                isbn_ebook,
                paginas,
                descripcion,
                precio,
                stock,
                portadaFinal,
                fecha_publicacion,
                autor_id,
                categoria_id,
                libroId
            ]);

            // Confirmar la actualización.

            commitIntentado = true;

            await conexion.commit();

            actualizacionConfirmada = true;
            transaccionIniciada = false;

        } catch (error) {

            // Revertir la transacción.

            if (
                conexion &&
                transaccionIniciada &&
                !actualizacionConfirmada
            ) {

                try {

                    await conexion.rollback();

                    transaccionIniciada = false;

                } catch (errorRollback) {

                    descartarConexion = true;

                    console.error(
                        'Error al revertir la edición del libro:',
                        errorRollback.code || errorRollback.message
                    );

                }

            }

            // Gestionar un COMMIT de resultado incierto.

            if (
                commitIntentado &&
                !actualizacionConfirmada
            ) {

                descartarConexion = true;

                estadoRespuesta = 500;

                cuerpoRespuesta = {
                    error: 'No se ha podido confirmar la actualización del libro. Recarga el catálogo antes de volver a intentarlo.'
                };

                console.error(
                    'Resultado incierto al confirmar la edición:',
                    {
                        libroId,
                        portadaFinal,
                        error: error.code || error.message
                    }
                );

            } else if (error.estadoHttp) {

                estadoRespuesta = error.estadoHttp;

                cuerpoRespuesta = {
                    error: error.message
                };

            } else if (error.code === 'ER_DUP_ENTRY') {

                estadoRespuesta = 409;

                cuerpoRespuesta = {
                    error: 'Ya existe otro libro con ese ISBN'
                };

            } else if (
                error.code === 'ER_NO_REFERENCED_ROW_2'
            ) {

                estadoRespuesta = 400;

                cuerpoRespuesta = {
                    error: 'El autor o la categoría no existen o están inactivos'
                };

            } else if (esErrorDisponibilidad(error)) {

                estadoRespuesta = 503;

                cuerpoRespuesta = {
                    error: clasificarErrorDB(error).mensaje
                };

            } else if (esErrorConcurrencia(error)) {

                estadoRespuesta = 409;

                cuerpoRespuesta = {
                    error: 'No se ha podido completar la edición por un conflicto concurrente. Recarga el libro y vuelve a intentarlo.'
                };

            } else {

                estadoRespuesta = 500;

                cuerpoRespuesta = {
                    error: 'No se ha podido actualizar el libro'
                };

                console.error(
                    'Error al actualizar el libro:',
                    error.code || error.message
                );

            }

            if (error.fatal) {
                descartarConexion = true;
            }

        } finally {

            // Liberar o descartar la conexión.

            if (conexion) {

                try {

                    if (descartarConexion) {
                        conexion.destroy();
                    } else {
                        conexion.release();
                    }

                } catch (errorConexion) {

                    console.error(
                        'Error al cerrar la conexión de edición:',
                        errorConexion.code || errorConexion.message
                    );

                    try {

                        conexion.destroy();

                    } catch (errorDestruccion) {

                        console.error(
                            'Error al descartar la conexión:',
                            errorDestruccion.code ||
                            errorDestruccion.message
                        );

                    }

                }

            }

        }

        // Limpiar la portada nueva si la edición ha fallado.

        if (!actualizacionConfirmada) {

            if (!commitIntentado) {

                await eliminarPortadaSubida(req.file);

            } else if (req.file?.path) {

                console.warn(
                    'Portada conservada por actualización incierta:',
                    req.file.filename
                );

            }

            return res
                .status(estadoRespuesta)
                .json(cuerpoRespuesta);

        }

        // Limpiar la portada anterior después del COMMIT.

        if (
            req.file &&
            typeof portadaAnterior === 'string' &&
            portadaAnterior !== portadaFinal
        ) {

            try {

                if (obtenerRutaPortada(portadaAnterior)) {

                    const [otrosLibros] = await pool.execute(

                        `SELECT id
                         FROM libros
                         WHERE portada = ?
                         LIMIT 1`,

                        [portadaAnterior]

                    );

                    if (otrosLibros.length === 0) {
                        await eliminarPortada(portadaAnterior);
                    }

                } else {

                    console.warn(
                        'No se ha eliminado una portada anterior con ruta no admitida:',
                        {
                            libroId,
                            portadaAnterior
                        }
                    );

                }

            } catch (errorLimpieza) {

                console.error(
                    'Error en la limpieza posterior a la edición:',
                    errorLimpieza.code || errorLimpieza.message
                );

            }

        }

        return res.status(200).json({
            mensaje: 'Libro actualizado correctamente'
        });

    }
);

// ==========================================================================
// CAMBIAR EL ESTADO DE UN LIBRO
// ==========================================================================

const cambiarEstadoLibro = (nuevoEstado) => {

    return async (req, res) => {

        res.set('Cache-Control', 'no-store');

        if (!esIdValido(req.params.id)) {
            return res.status(400).json({
                error: 'El identificador del libro no es válido'
            });
        }

        const libroId = Number(req.params.id);

        let conexion = null;
        let transaccionIniciada = false;
        let commitIntentado = false;
        let commitConfirmado = false;
        let descartarConexion = false;

        let estadoRespuesta = 200;
        let cuerpoRespuesta = null;

        const crearErrorControlado = (estado, mensaje) => {

            const error = new Error(mensaje);
            error.estadoHttp = estado;

            return error;

        };

        try {

            conexion = await pool.getConnection();

            try {

                await conexion.beginTransaction();

                transaccionIniciada = true;

            } catch (error) {

                descartarConexion = true;
                throw error;

            }

            // Obtener y bloquear el libro.

            const [libros] = await conexion.execute(

                `SELECT
                    id,
                    activo,
                    portada,
                    autor_id,
                    categoria_id
                 FROM libros
                 WHERE id = ?
                 FOR UPDATE`,

                [libroId]

            );

            if (libros.length === 0) {

                throw crearErrorControlado(
                    404,
                    'Libro no encontrado'
                );

            }

            const libro = libros[0];

            const estadoActual = Number(libro.activo);

            if (
                estadoActual !== 0 &&
                estadoActual !== 1
            ) {

                throw crearErrorControlado(
                    409,
                    'El estado actual del libro no es válido'
                );

            }

            // Operación idempotente.

            if (estadoActual === nuevoEstado) {

                cuerpoRespuesta = {

                    mensaje: nuevoEstado === 1
                        ? 'El libro ya está activo'
                        : 'El libro ya está dado de baja',

                    libroId,
                    activo: nuevoEstado,
                    modificado: false

                };

            } else {

                // Validaciones adicionales para reactivar.

                if (nuevoEstado === 1) {

                    if (
                        !esIdValido(libro.autor_id) ||
                        !esIdValido(libro.categoria_id)
                    ) {

                        throw crearErrorControlado(
                            409,
                            'El libro no tiene un autor o una categoría válidos'
                        );

                    }

                    // Comprobar y bloquear el autor.

                    const [autores] = await conexion.execute(

                        `SELECT id, activo
                         FROM autores
                         WHERE id = ?
                         LOCK IN SHARE MODE`,

                        [libro.autor_id]

                    );

                    if (
                        autores.length === 0 ||
                        Number(autores[0].activo) !== 1
                    ) {

                        throw crearErrorControlado(
                            409,
                            'No se puede reactivar el libro porque su autor no existe o está inactivo'
                        );

                    }

                    // Comprobar y bloquear la categoría.

                    const [categorias] = await conexion.execute(

                        `SELECT id, activo
                         FROM categorias
                         WHERE id = ?
                         LOCK IN SHARE MODE`,

                        [libro.categoria_id]

                    );

                    if (
                        categorias.length === 0 ||
                        Number(categorias[0].activo) !== 1
                    ) {

                        throw crearErrorControlado(
                            409,
                            'No se puede reactivar el libro porque su categoría no existe o está inactiva'
                        );

                    }

                    // Validar la ruta de la portada.

                    const rutaPortada = obtenerRutaPortada(
                        libro.portada
                    );

                    if (!rutaPortada) {

                        throw crearErrorControlado(
                            409,
                            'No se puede reactivar el libro porque su portada no es válida'
                        );

                    }

                    // Comprobar la existencia física de la portada.

                    let informacionPortada;

                    try {

                        informacionPortada = await fs.lstat(
                            rutaPortada
                        );

                    } catch (errorPortada) {

                        if (
                            errorPortada.code === 'ENOENT' ||
                            errorPortada.code === 'ENOTDIR'
                        ) {

                            throw crearErrorControlado(
                                409,
                                'No se puede reactivar el libro porque su portada no existe'
                            );

                        }

                        throw errorPortada;

                    }

                    if (
                        !informacionPortada.isFile() ||
                        informacionPortada.size <= 0
                    ) {

                        throw crearErrorControlado(
                            409,
                            'No se puede reactivar el libro porque su portada no es válida'
                        );

                    }

                }

                // Actualizar exclusivamente el estado.

                const [resultado] = await conexion.execute(

                    `UPDATE libros
                     SET activo = ?
                     WHERE id = ?
                       AND activo = ?`,

                    [
                        nuevoEstado,
                        libroId,
                        estadoActual
                    ]

                );

                if (resultado.affectedRows !== 1) {

                    throw crearErrorControlado(
                        409,
                        'No se ha podido cambiar el estado del libro. Recarga el catálogo y vuelve a intentarlo.'
                    );

                }

                cuerpoRespuesta = {

                    mensaje: nuevoEstado === 1
                        ? 'Libro reactivado correctamente'
                        : 'Libro dado de baja correctamente',

                    libroId,
                    activo: nuevoEstado,
                    modificado: true

                };

            }

            // Confirmar la transacción.

            commitIntentado = true;

            await conexion.commit();

            commitConfirmado = true;
            transaccionIniciada = false;

        } catch (error) {

            // Revertir la transacción.

            if (
                conexion &&
                transaccionIniciada &&
                !commitConfirmado
            ) {

                try {

                    await conexion.rollback();

                    transaccionIniciada = false;

                } catch (errorRollback) {

                    descartarConexion = true;

                    console.error(
                        'Error al revertir el cambio de estado:',
                        errorRollback.code ||
                        errorRollback.message
                    );

                }

            }

            // Gestionar un COMMIT de resultado incierto.

            if (
                commitIntentado &&
                !commitConfirmado
            ) {

                descartarConexion = true;

                estadoRespuesta = 500;

                cuerpoRespuesta = {
                    error: 'No se ha podido confirmar el cambio de estado. Recarga el catálogo antes de volver a intentarlo.'
                };

                console.error(
                    'Resultado incierto al confirmar el estado del libro:',
                    {
                        libroId,
                        nuevoEstado,
                        error: error.code || error.message
                    }
                );

            } else if (error.estadoHttp) {

                estadoRespuesta = error.estadoHttp;

                cuerpoRespuesta = {
                    error: error.message
                };

            } else if (esErrorDisponibilidad(error)) {

                estadoRespuesta = 503;

                cuerpoRespuesta = {
                    error: clasificarErrorDB(error).mensaje
                };

            } else if (esErrorConcurrencia(error)) {

                estadoRespuesta = 409;

                cuerpoRespuesta = {
                    error: 'No se ha podido cambiar el estado por un conflicto concurrente. Recarga el catálogo y vuelve a intentarlo.'
                };

            } else {

                estadoRespuesta = 500;

                cuerpoRespuesta = {
                    error: nuevoEstado === 1
                        ? 'No se ha podido reactivar el libro'
                        : 'No se ha podido dar de baja el libro'
                };

                console.error(
                    'Error al cambiar el estado del libro:',
                    {
                        libroId,
                        nuevoEstado,
                        error: error.code || error.message
                    }
                );

            }

            if (error.fatal) {
                descartarConexion = true;
            }

        } finally {

            // Liberar o descartar la conexión.

            if (conexion) {

                try {

                    if (descartarConexion) {
                        conexion.destroy();
                    } else {
                        conexion.release();
                    }

                } catch (errorConexion) {

                    console.error(
                        'Error al cerrar la conexión del cambio de estado:',
                        errorConexion.code ||
                        errorConexion.message
                    );

                    try {

                        conexion.destroy();

                    } catch (errorDestruccion) {

                        console.error(
                            'Error al descartar la conexión:',
                            errorDestruccion.code ||
                            errorDestruccion.message
                        );

                    }

                }

            }

        }

        return res
            .status(estadoRespuesta)
            .json(cuerpoRespuesta);

    };

};

// ==========================================================================
// DAR DE BAJA UN LIBRO
// ==========================================================================

router.delete(
    '/:id',
    impedirCache,
    verificarToken,
    verificarAdmin,
    cambiarEstadoLibro(0)
);

// ==========================================================================
// REACTIVAR UN LIBRO
// ==========================================================================

router.patch(
    '/:id/reactivar',
    impedirCache,
    verificarToken,
    verificarAdmin,
    cambiarEstadoLibro(1)
);

// ==========================================================================
// EXPORTAR ROUTER
// ==========================================================================

module.exports = router;
