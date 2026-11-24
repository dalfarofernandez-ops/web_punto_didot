const express = require('express');
const router = express.Router();
const pool = require('../db');
const { verificarToken, verificarAdmin } = require('../middleware/auth');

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
        `, [req.params.id]);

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
        const {
            nombre,
            apellidos,
            biografia
        } = req.body;

        const [result] = await pool.query(`
            INSERT INTO autores (
                nombre,
                apellidos,
                biografia
            )
            VALUES (?, ?, ?)
        `, [
            nombre,
            apellidos,
            biografia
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
        const { nombre, apellidos, biografia } = req.body;

        const [result] = await pool.query(`
            UPDATE autores
            SET
                nombre = ?,
                apellidos = ?,
                biografia = ?
            WHERE id = ?
        `, [
            nombre,
            apellidos,
            biografia,
            req.params.id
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
        const [result] = await pool.query(
            'UPDATE autores SET activo = 0 WHERE id = ? AND activo = 1',
            [req.params.id]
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
        const [result] = await pool.query(
            'UPDATE autores SET activo = 1 WHERE id = ? AND activo = 0',
            [req.params.id]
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