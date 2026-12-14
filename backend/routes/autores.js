const express = require('express');
const router = express.Router();
const pool = require('../db');
const { verificarToken, verificarAdmin } = require('../middleware/auth');

const LIMITES_AUTOR = Object.freeze({
    NOMBRE: 100,
    APELLIDOS: 150,
    BIOGRAFIA: 65535,
    ID: 2147483647
});

const esIdValido = valor => {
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

    return Number.isSafeInteger(numero) &&
        numero > 0 &&
        numero <= LIMITES_AUTOR.ID;
};

const validarDatosAutor = datos => {
    if (!datos || typeof datos !== 'object' || Array.isArray(datos)) {
        return {
            valido: false,
            error: 'Los datos del autor no son válidos'
        };
    }

    const { nombre, apellidos, biografia } = datos;

    if (
        typeof nombre !== 'string' ||
        !nombre.trim() ||
        nombre.trim().length > LIMITES_AUTOR.NOMBRE
    ) {
        return {
            valido: false,
            error: 'El nombre es obligatorio y no puede superar los 100 caracteres'
        };
    }

    if (
        typeof apellidos !== 'string' ||
        !apellidos.trim() ||
        apellidos.trim().length > LIMITES_AUTOR.APELLIDOS
    ) {
        return {
            valido: false,
            error: 'Los apellidos son obligatorios y no pueden superar los 150 caracteres'
        };
    }

    if (
        biografia !== undefined &&
        biografia !== null &&
        typeof biografia !== 'string'
    ) {
        return {
            valido: false,
            error: 'La biografía debe ser un texto'
        };
    }

    const biografiaNormalizada =
        typeof biografia === 'string' && biografia.trim()
            ? biografia.trim()
            : null;

    if (
        biografiaNormalizada &&
        Buffer.byteLength(biografiaNormalizada, 'utf8') >
            LIMITES_AUTOR.BIOGRAFIA
    ) {
        return {
            valido: false,
            error: 'La biografía supera el tamaño máximo permitido'
        };
    }

    return {
        valido: true,
        datos: {
            nombre: nombre.trim(),
            apellidos: apellidos.trim(),
            biografia: biografiaNormalizada
        }
    };
};

router.get('/', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT
                id,
                nombre,
                apellidos,
                biografia,
                fecha_registro,
                activo
            FROM autores
            WHERE activo = 1
            ORDER BY id
        `);

        res.json(rows);
    } catch (error) {
        console.error('Error al obtener autores:', error);

        res.status(500).json({
            error: 'No se han podido obtener los autores'
        });
    }
});

router.get('/admin', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT
                id,
                nombre,
                apellidos,
                biografia,
                fecha_registro,
                activo
            FROM autores
            ORDER BY id
        `);

        res.json(rows);

    } catch (error) {
        console.error('Error al obtener autores para administración:', error);

        res.status(500).json({
            error: 'No se han podido obtener los autores'
        });
    }
});

router.get('/:id', async (req, res) => {
    if (!esIdValido(req.params.id)) {
        return res.status(400).json({
            error: 'El identificador del autor no es válido'
        });
    }

    try {
        const [rows] = await pool.query(`
            SELECT
                id,
                nombre,
                apellidos,
                biografia,
                fecha_registro,
                activo
            FROM autores
            WHERE id = ? AND activo = 1
        `, [Number(req.params.id)]);

        if (rows.length === 0) {
            return res.status(404).json({
                error: 'Autor no encontrado'
            });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error('Error al obtener autor:', error);

        res.status(500).json({
            error: 'No se ha podido obtener el autor'
        });
    }
});

router.post('/', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const validacion = validarDatosAutor(req.body);

        if (!validacion.valido) {
            return res.status(400).json({
                error: validacion.error
            });
        }

        const [result] = await pool.query(`
            INSERT INTO autores (
                nombre,
                apellidos,
                biografia
            )
            VALUES (?, ?, ?)
        `, [
            validacion.datos.nombre,
            validacion.datos.apellidos,
            validacion.datos.biografia
        ]);

        res.status(201).json({
            mensaje: 'Autor creado correctamente',
            autorId: result.insertId
        });

    } catch (error) {
        console.error('Error al crear el autor:', error);

        res.status(500).json({
            error: 'No se ha podido crear el autor'
        });
    }
});

router.put('/:id', verificarToken, verificarAdmin, async (req, res) => {
    try {
        if (!esIdValido(req.params.id)) {
            return res.status(400).json({
                error: 'El identificador del autor no es válido'
            });
        }

        const validacion = validarDatosAutor(req.body);

        if (!validacion.valido) {
            return res.status(400).json({
                error: validacion.error
            });
        }

        const [result] = await pool.query(`
            UPDATE autores
            SET
                nombre = ?,
                apellidos = ?,
                biografia = ?
            WHERE id = ?
        `, [
            validacion.datos.nombre,
            validacion.datos.apellidos,
            validacion.datos.biografia,
            Number(req.params.id)
        ]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'Autor no encontrado'
            });
        }

        res.json({
            mensaje: 'Autor actualizado correctamente'
        });

    } catch (error) {
        console.error('Error al actualizar el autor:', error);

        res.status(500).json({
            error: 'No se ha podido actualizar el autor'
        });
    }
});

router.delete('/:id', verificarToken, verificarAdmin, async (req, res) => {
    try {
        if (!esIdValido(req.params.id)) {
            return res.status(400).json({
                error: 'El identificador del autor no es válido'
            });
        }

        const [result] = await pool.query(
            'UPDATE autores SET activo = 0 WHERE id = ? AND activo = 1',
            [Number(req.params.id)]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'Autor no encontrado o ya dado de baja'
            });
        }

        res.json({
            mensaje: 'Autor dado de baja correctamente'
        });

    } catch (error) {
        console.error('Error al dar de baja el autor:', error);

        res.status(500).json({
            error: 'No se ha podido dar de baja el autor'
        });
    }
});

router.patch('/:id/reactivar', verificarToken, verificarAdmin, async (req, res) => {
    try {
        if (!esIdValido(req.params.id)) {
            return res.status(400).json({
                error: 'El identificador del autor no es válido'
            });
        }

        const [result] = await pool.query(
            'UPDATE autores SET activo = 1 WHERE id = ? AND activo = 0',
            [Number(req.params.id)]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'Autor no encontrado o ya activo'
            });
        }

        res.json({
            mensaje: 'Autor reactivado correctamente'
        });

    } catch (error) {
        console.error('Error al reactivar el autor:', error);

        res.status(500).json({
            error: 'No se ha podido reactivar el autor'
        });
    }
});

module.exports = router;
