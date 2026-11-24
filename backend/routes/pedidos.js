const express = require('express');
const router = express.Router();
const pool = require('../db');
const {
    verificarToken,
    verificarAdmin
} = require('../middleware/auth');

router.get('/', verificarToken, async (req, res) => {

    const usuario_id = Number(req.usuario.id);

    if (!Number.isInteger(usuario_id) || usuario_id <= 0) {
        return res.status(401).json({
            error: 'Usuario no autenticado'
        });
    }

    try {

        const [rows] = await pool.query(`
            SELECT
                p.id,
                CONCAT(u.nombre, ' ', u.apellidos) AS usuario,
                p.fecha_pedido,
                p.estado,
                p.total
            FROM pedidos p
            JOIN usuarios u ON u.id = p.usuario_id
            WHERE p.usuario_id = ?
            ORDER BY p.id
        `, [usuario_id]);

        res.json(rows);

    } catch (error) {

        console.error('Error al obtener pedidos:', error);

        res.status(500).json({
            error: 'No se han podido obtener los pedidos'
        });

    }

});

router.get('/admin', verificarToken, verificarAdmin, async (req, res) => {

    try {

        const [rows] = await pool.query(`
            SELECT
                p.id,
                p.usuario_id,
                CONCAT(u.nombre, ' ', u.apellidos) AS usuario,
                u.email,
                p.fecha_pedido,
                p.estado,
                p.total
            FROM pedidos p
            JOIN usuarios u
                ON u.id = p.usuario_id
            ORDER BY p.id DESC
        `);

        res.json(rows);

    } catch (error) {

        console.error(
            'Error al obtener pedidos para administración:',
            error
        );

        res.status(500).json({
            error: 'No se han podido obtener los pedidos'
        });

    }

});

router.get('/admin/:id', verificarToken, verificarAdmin, async (req, res) => {

    const pedidoId = Number(req.params.id);

    if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
        return res.status(400).json({
            error: 'El identificador del pedido no es válido'
        });
    }

    try {

        const [rows] = await pool.query(`
            SELECT
                p.id AS pedido_id,
                p.usuario_id,
                CONCAT(u.nombre, ' ', u.apellidos) AS usuario,
                u.email,
                p.fecha_pedido,
                p.estado,
                p.total,
                l.id AS libro_id,
                l.titulo,
                l.portada,
                lp.cantidad,
                lp.precio_unitario
            FROM pedidos p
            JOIN usuarios u
                ON u.id = p.usuario_id
            JOIN lineas_pedido lp
                ON lp.pedido_id = p.id
            JOIN libros l
                ON l.id = lp.libro_id
            WHERE p.id = ?
            ORDER BY lp.id
        `, [pedidoId]);

        if (rows.length === 0) {

            return res.status(404).json({
                error: 'Pedido no encontrado'
            });

        }

        const pedido = {

            id: rows[0].pedido_id,
            usuario_id: rows[0].usuario_id,
            usuario: rows[0].usuario,
            email: rows[0].email,
            fecha_pedido: rows[0].fecha_pedido,
            estado: rows[0].estado,
            total: rows[0].total,

            libros: rows.map(row => ({
                id: row.libro_id,
                titulo: row.titulo,
                portada: row.portada,
                cantidad: row.cantidad,
                precio_unitario: row.precio_unitario
            }))

        };

        res.json(pedido);

    } catch (error) {

        console.error(
            'Error al obtener el detalle del pedido para administración:',
            error
        );

        res.status(500).json({
            error: 'No se ha podido obtener el pedido'
        });

    }

});

router.get('/:id', verificarToken, async (req, res) => {

    const pedidoId = Number(req.params.id);

    if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
        return res.status(400).json({
            error: 'El identificador del pedido no es válido'
        });
    }

    try {

        const usuario_id = req.usuario.id;

        if (!usuario_id) {

            return res.status(400).json({
                error: 'El usuario es obligatorio'
            });

        }

        const [rows] = await pool.query(`
            SELECT
                p.id AS pedido_id,
                p.fecha_pedido,
                p.estado,
                p.total,
                p.direccion,
                p.ciudad,
                p.codigo_postal,
                l.id AS libro_id,
                l.titulo,
                l.portada,
                lp.cantidad,
                lp.precio_unitario
            FROM pedidos p
            JOIN lineas_pedido lp
                ON lp.pedido_id = p.id
            JOIN libros l
                ON l.id = lp.libro_id
            WHERE p.id = ?
              AND p.usuario_id = ?
            ORDER BY lp.id
        `, [
            pedidoId,
            usuario_id
        ]);

        if (rows.length === 0) {

            return res.status(404).json({
                error: 'Pedido no encontrado'
            });

        }

        const pedido = {
            id: rows[0].pedido_id,
            fecha_pedido: rows[0].fecha_pedido,
            estado: rows[0].estado,
            total: rows[0].total,
            direccion: rows[0].direccion,
            ciudad: rows[0].ciudad,
            codigo_postal: rows[0].codigo_postal,

            libros: rows.map(row => ({
                id: row.libro_id,
                titulo: row.titulo,
                portada: row.portada,
                cantidad: row.cantidad,
                precio_unitario: row.precio_unitario
            }))
        };

        res.json(pedido);

    } catch (error) {

        console.error(
            'Error al obtener el detalle del pedido:',
            error
        );

        res.status(500).json({
            error: 'No se ha podido obtener el pedido'
        });

    }

});

router.patch('/:id/estado', verificarToken, verificarAdmin, async (req, res) => {

    const pedidoId = Number(req.params.id);

    if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
        return res.status(400).json({
            error: 'El identificador del pedido no es válido'
        });
    }

    const { estado } = req.body;

    const estadosPermitidos = [
        'pendiente',
        'pagado',
        'enviado',
        'entregado',
        'cancelado'
    ];

    if (!estadosPermitidos.includes(estado)) {
        return res.status(400).json({
            error: 'Estado de pedido no válido'
        });
    }

    let connection;
    let transaccionIniciada = false;

    try {

        connection = await pool.getConnection();

        await connection.beginTransaction();
        transaccionIniciada = true;

        const [pedidos] = await connection.query(`
            SELECT
                id,
                estado
            FROM pedidos
            WHERE id = ?
            FOR UPDATE
        `, [pedidoId]);

        if (pedidos.length === 0) {

            await connection.rollback();
            transaccionIniciada = false;

            return res.status(404).json({
                error: 'Pedido no encontrado'
            });

        }

        const pedido = pedidos[0];

        if (pedido.estado === estado) {

            await connection.rollback();
            transaccionIniciada = false;

            return res.json({
                mensaje: 'El pedido ya tiene ese estado'
            });

        }

        // Definir transiciones permitidas
        const transicionesPermitidas = {
            pendiente: ['pagado', 'cancelado'],
            pagado: ['enviado', 'cancelado'],
            enviado: ['entregado'],
            entregado: [],
            cancelado: []
        };

        if (!transicionesPermitidas[pedido.estado]?.includes(estado)) {

            await connection.rollback();
            transaccionIniciada = false;

            return res.status(400).json({
                error: 'No se permite cambiar el pedido a ese estado'
            });

        }

        // Si se cancela, devolver el stock de los libros
        if (estado === 'cancelado') {

            const [lineas] = await connection.query(`
                SELECT
                    libro_id,
                    cantidad
                FROM lineas_pedido
                WHERE pedido_id = ?
            `, [pedidoId]);

            for (const linea of lineas) {

                await connection.query(`
                    UPDATE libros
                    SET stock = stock + ?
                    WHERE id = ?
                `, [
                    linea.cantidad,
                    linea.libro_id
                ]);

            }

        }

        // Actualizar el estado
        await connection.query(`
            UPDATE pedidos
            SET estado = ?
            WHERE id = ?
        `, [
            estado,
            pedidoId
        ]);

        await connection.commit();
        transaccionIniciada = false;

        res.json({
            mensaje: 'Estado del pedido actualizado correctamente'
        });

    } catch (error) {

        if (connection && transaccionIniciada) {

            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    'Error al deshacer la transacción:',
                    rollbackError
                );
            }

        }

        console.error(
            'Error al actualizar el estado del pedido:',
            error
        );

        res.status(500).json({
            error: 'No se ha podido actualizar el estado del pedido'
        });

    } finally {

        if (connection) {
            connection.release();
        }

    }

});

router.post('/', verificarToken, async (req, res) => {

    let connection;
    let transaccionIniciada = false;

    try {

        const {
            carrito,
            direccion,
            ciudad,
            codigoPostal
        } = req.body;

        const usuario_id = Number(req.usuario.id);

        // Validar usuario autenticado
        if (!Number.isInteger(usuario_id) || usuario_id <= 0) {
            return res.status(401).json({
                error: 'Usuario no autenticado'
            });
        }

        // Validar datos del carrito y envío
        if (
            !Array.isArray(carrito) ||
            carrito.length === 0 ||
            typeof direccion !== 'string' ||
            !direccion.trim() ||
            typeof ciudad !== 'string' ||
            !ciudad.trim() ||
            typeof codigoPostal !== 'string' ||
            !codigoPostal.trim()
        ) {
            return res.status(400).json({
                error: 'Los datos de envío y el carrito son obligatorios'
            });
        }

        // Validar longitudes
        if (
            direccion.trim().length > 255 ||
            ciudad.trim().length > 100 ||
            codigoPostal.trim().length > 10
        ) {
            return res.status(400).json({
                error: 'Los datos de envío superan la longitud permitida'
            });
        }

        // Normalizar y validar los productos del carrito
        const productosCarrito = carrito.map(item => {

            if (
                !item ||
                typeof item !== 'object' ||
                Array.isArray(item)
            ) {
                return {
                    id: NaN,
                    quantity: NaN
                };
            }

            return {
                id: Number(item.id),
                quantity: item.quantity
            };

        });

        const idsCarrito = productosCarrito.map(item => item.id);

        if (
            idsCarrito.some(id => !Number.isInteger(id) || id <= 0) ||
            new Set(idsCarrito).size !== idsCarrito.length
        ) {
            return res.status(400).json({
                error: 'El carrito contiene identificadores no válidos o libros duplicados'
            });
        }

        if (
            productosCarrito.some(item =>
                !Number.isSafeInteger(item.quantity) ||
                item.quantity <= 0
            )
        ) {
            return res.status(400).json({
                error: 'Las cantidades del carrito no son válidas'
            });
        }

        // Ordenar libros por ID para reducir el riesgo de interbloqueos
        // cuando varios pedidos se crean simultáneamente.
        productosCarrito.sort((a, b) => a.id - b.id);

        // Obtener conexión e iniciar transacción
        connection = await pool.getConnection();

        await connection.beginTransaction();
        transaccionIniciada = true;

        // Comprobar que el usuario siga activo y sea cliente
        const [usuarios] = await connection.query(`
            SELECT id, rol
            FROM usuarios
            WHERE id = ?
              AND activo = 1
            FOR UPDATE
        `, [usuario_id]);

        if (usuarios.length === 0) {

            await connection.rollback();
            transaccionIniciada = false;

            return res.status(401).json({
                error: 'El usuario no existe o está inactivo'
            });

        }

        // Solo los clientes pueden crear pedidos
        if (usuarios[0].rol !== 'cliente') {

            await connection.rollback();
            transaccionIniciada = false;

            return res.status(403).json({
                error: 'Solo los clientes pueden realizar pedidos'
            });

        }

        let totalCentimos = 0;

        const productos = [];

        // Comprobar libros y precios reales de la base de datos
        for (const item of productosCarrito) {

            const [rows] = await connection.query(`
                SELECT
                    id,
                    titulo,
                    precio,
                    stock
                FROM libros
                WHERE id = ?
                  AND activo = 1
                FOR UPDATE
            `, [item.id]);

            if (rows.length === 0) {

                await connection.rollback();
                transaccionIniciada = false;

                return res.status(400).json({
                    error: 'Uno de los libros no existe o no está disponible'
                });

            }

            const libro = rows[0];

            if (libro.stock < item.quantity) {

                await connection.rollback();
                transaccionIniciada = false;

                return res.status(400).json({
                    error: `No hay suficiente stock de "${libro.titulo}"`
                });

            }

            const precio = Number(libro.precio);

            if (!Number.isFinite(precio) || precio < 0) {

                throw new Error('El precio del libro no es válido');

            }

            // Trabajar en céntimos para evitar errores de precisión
            const precioCentimos = Math.round(precio * 100);

            const subtotalCentimos = precioCentimos * item.quantity;

            if (
                !Number.isSafeInteger(subtotalCentimos) ||
                !Number.isSafeInteger(totalCentimos + subtotalCentimos)
            ) {
                throw new Error('El importe del pedido no es válido');
            }

            // DECIMAL(10,2) admite como máximo 99.999.999,99 euros.
            if (totalCentimos + subtotalCentimos > 9999999999) {

                await connection.rollback();
                transaccionIniciada = false;

                return res.status(400).json({
                    error: 'El importe del pedido supera el máximo permitido'
                });

            }

            totalCentimos += subtotalCentimos;

            productos.push({
                libroId: libro.id,
                cantidad: item.quantity,
                precioUnitario: (precioCentimos / 100).toFixed(2)
            });

        }

        const total = (totalCentimos / 100).toFixed(2);

        // Crear pedido
        const [pedido] = await connection.query(`
            INSERT INTO pedidos
                (
                    usuario_id,
                    direccion,
                    ciudad,
                    codigo_postal,
                    total
                )
            VALUES
                (?, ?, ?, ?, ?)
        `, [
            usuario_id,
            direccion.trim(),
            ciudad.trim(),
            codigoPostal.trim(),
            total
        ]);

        // Crear líneas y descontar stock
        for (const producto of productos) {

            await connection.query(`
                INSERT INTO lineas_pedido
                    (
                        pedido_id,
                        libro_id,
                        cantidad,
                        precio_unitario
                    )
                VALUES
                    (?, ?, ?, ?)
            `, [
                pedido.insertId,
                producto.libroId,
                producto.cantidad,
                producto.precioUnitario
            ]);

            const [resultadoStock] = await connection.query(`
                UPDATE libros
                SET stock = stock - ?
                WHERE id = ?
                  AND stock >= ?
                  AND activo = 1
            `, [
                producto.cantidad,
                producto.libroId,
                producto.cantidad
            ]);

            if (resultadoStock.affectedRows !== 1) {
                throw new Error('No hay suficiente stock para completar el pedido');
            }

        }

        // Confirmar transacción
        await connection.commit();
        transaccionIniciada = false;

        res.status(201).json({
            mensaje: 'Pedido creado correctamente',
            pedidoId: pedido.insertId,
            total: Number(total)
        });

    } catch (error) {

        if (connection && transaccionIniciada) {

            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    'Error al deshacer la transacción:',
                    rollbackError
                );
            }

        }

        console.error('Error al crear pedido:', error);

        res.status(500).json({
            error: 'No se ha podido crear el pedido'
        });

    } finally {

        if (connection) {
            connection.release();
        }

    }

});

module.exports = router;