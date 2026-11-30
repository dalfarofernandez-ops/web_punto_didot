const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const pool = require('../db');
const { notificarNuevaConsulta } = require('../services/email');

const {
    verificarToken,
    verificarAdmin
} = require('../middleware/auth');

// Protección contra envíos masivos
const contactoLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
        error: 'Has realizado demasiados intentos. Inténtalo de nuevo en 15 minutos.'
    }
});

// POST /api/contacto
// Recibir y almacenar una consulta de contacto

router.post('/', contactoLimiter, async (req, res) => {

    try {

        const datos = req.body;

        if (!datos || typeof datos !== 'object' || Array.isArray(datos)) {
            return res.status(400).json({
                error: 'Los datos enviados no son válidos.'
            });
        }

        // Normalizar los campos de texto
        const limpiar = (valor) =>
            typeof valor === 'string' ? valor.trim() : '';

        const nombre = limpiar(datos.nombre);
        const email = limpiar(datos.email);
        const telefono = limpiar(datos.telefono);
        const genero = limpiar(datos.genero);
        const asunto = limpiar(datos.asunto);
        const mensaje = limpiar(datos.mensaje);

        const privacidadAceptada =
            datos.privacidad_aceptada === true;

        // Validar campos obligatorios
        if (!nombre || !email || !asunto || !mensaje) {
            return res.status(400).json({
                error: 'Completa todos los campos obligatorios.'
            });
        }

        // Validar correo electrónico
        const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailValido.test(email)) {
            return res.status(400).json({
                error: 'Introduce un correo electrónico válido.'
            });
        }

        // Validar longitud de los campos
        if (
            nombre.length > 150 ||
            email.length > 254 ||
            telefono.length > 30 ||
            genero.length > 100 ||
            asunto.length > 200 ||
            mensaje.length > 5000
        ) {
            return res.status(400).json({
                error: 'Alguno de los campos supera la longitud permitida.'
            });
        }

        // Validar aceptación de privacidad
        if (!privacidadAceptada) {
            return res.status(400).json({
                error: 'Debes aceptar la política de privacidad.'
            });
        }

        // Guardar la consulta en la base de datos
        const sql = `
            INSERT INTO consultas_contacto (
                nombre,
                email,
                telefono,
                genero,
                asunto,
                mensaje,
                privacidad_aceptada
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `;

        const [resultado] = await pool.execute(sql, [
            nombre,
            email,
            telefono || null,
            genero || null,
            asunto,
            mensaje,
            1
        ]);

        // Notificar la nueva consulta sin bloquear la respuesta
        notificarNuevaConsulta(resultado.insertId)
            .then(() => {
                console.log(
                    `Notificación enviada para la consulta #${resultado.insertId}`
                );
            })
            .catch(error => {
                console.error(
                    `Error al notificar la consulta #${resultado.insertId}:`,
                    error.code || error.name
                );
            });

        // Confirmar el almacenamiento
        return res.status(201).json({
            mensaje: 'Tu consulta se ha enviado correctamente.',
            id: resultado.insertId
        });

    } catch (error) {

        console.error(
            'Error al guardar la consulta de contacto:',
            error.code || error.name
        );

        return res.status(500).json({
            error: 'No se ha podido enviar la consulta. Inténtalo de nuevo.'
        });

    }

});


// ==========================================================
// ADMINISTRACIÓN DE CONSULTAS DE CONTACTO
// ==========================================================


// GET /api/contacto/admin
// Obtener y filtrar las consultas recibidas

router.get('/admin', verificarToken, verificarAdmin, async (req, res) => {

    try {

        const { estado } = req.query;

        const estadosPermitidos = [
            'pendiente',
            'leida',
            'respondida',
            'archivada'
        ];

        if (
            estado !== undefined &&
            !estadosPermitidos.includes(estado)
        ) {
            return res.status(400).json({
                error: 'El estado de la consulta no es válido.'
            });
        }

        let sql = `
            SELECT
                id,
                nombre,
                email,
                asunto,
                estado,
                fecha_creacion,
                fecha_actualizacion
            FROM consultas_contacto
        `;

        const parametros = [];

        // Filtrar por estado si se ha solicitado
        if (estado !== undefined) {

            sql += ' WHERE estado = ?';

            parametros.push(estado);

        }

        // Mostrar primero las consultas más recientes
        sql += ' ORDER BY fecha_creacion DESC, id DESC';

        const [consultas] = await pool.execute(
            sql,
            parametros
        );

        res.setHeader('Cache-Control', 'no-store');

        return res.json(consultas);

    } catch (error) {

        console.error(
            'Error al obtener las consultas de contacto:',
            error.code || error.name
        );

        return res.status(500).json({
            error: 'No se han podido obtener las consultas.'
        });

    }

});


// GET /api/contacto/admin/:id
// Obtener el detalle completo de una consulta

router.get('/admin/:id', verificarToken, verificarAdmin, async (req, res) => {

    const consultaId = Number(req.params.id);

    // Validar el identificador de la consulta
    if (
        !Number.isSafeInteger(consultaId) ||
        consultaId <= 0 ||
        consultaId > 4294967295
    ) {
        return res.status(400).json({
            error: 'El identificador de la consulta no es válido.'
        });
    }

    try {

        const [consultas] = await pool.execute(`
            SELECT
                id,
                nombre,
                email,
                telefono,
                genero,
                asunto,
                mensaje,
                privacidad_aceptada,
                estado,
                fecha_creacion,
                fecha_actualizacion
            FROM consultas_contacto
            WHERE id = ?
        `, [consultaId]);

        // Comprobar que la consulta existe
        if (consultas.length === 0) {

            return res.status(404).json({
                error: 'Consulta no encontrada.'
            });

        }

        // Evitar almacenar datos personales en caché
        res.setHeader('Cache-Control', 'no-store');

        return res.json(consultas[0]);

    } catch (error) {

        console.error(
            'Error al obtener el detalle de la consulta:',
            error.code || error.name
        );

        return res.status(500).json({
            error: 'No se ha podido obtener la consulta.'
        });

    }

});


// PATCH /api/contacto/admin/:id/estado
// Actualizar el estado de una consulta

router.patch('/admin/:id/estado', verificarToken, verificarAdmin, async (req, res) => {

    const consultaId = Number(req.params.id);

    // Validar el identificador de la consulta
    if (
        !Number.isSafeInteger(consultaId) ||
        consultaId <= 0 ||
        consultaId > 4294967295
    ) {
        return res.status(400).json({
            error: 'El identificador de la consulta no es válido.'
        });
    }

    // Obtener el nuevo estado
    const estado = req.body?.estado;

    const estadosPermitidos = [
        'pendiente',
        'leida',
        'respondida',
        'archivada'
    ];

    // Validar el estado solicitado
    if (!estadosPermitidos.includes(estado)) {

        return res.status(400).json({
            error: 'El estado de la consulta no es válido.'
        });

    }

    try {

        // Actualizar únicamente el estado de la consulta
        const [resultado] = await pool.execute(`
            UPDATE consultas_contacto
            SET estado = ?
            WHERE id = ?
        `, [
            estado,
            consultaId
        ]);

        // Comprobar si la consulta existe
        if (resultado.affectedRows === 0) {

            const [consultas] = await pool.execute(`
                SELECT id
                FROM consultas_contacto
                WHERE id = ?
            `, [consultaId]);

            if (consultas.length === 0) {

                return res.status(404).json({
                    error: 'Consulta no encontrada.'
                });

            }

        }

        res.setHeader('Cache-Control', 'no-store');

        return res.json({
            mensaje: 'Estado de la consulta actualizado correctamente.',
            id: consultaId,
            estado: estado
        });

    } catch (error) {

        console.error(
            'Error al actualizar el estado de la consulta:',
            error.code || error.name
        );

        return res.status(500).json({
            error: 'No se ha podido actualizar el estado de la consulta.'
        });

    }

});


module.exports = router;