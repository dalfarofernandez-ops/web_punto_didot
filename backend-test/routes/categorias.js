const express = require('express');
const router = express.Router();
const pool = require('../db');

// Middleware de autenticación y autorización
const { verificarToken, verificarAdmin } = require('../middleware/auth');

// ==========================================
// GET /api/categorias
// Público: obtener categorías activas
// ==========================================
router.get('/', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT
                id,
                nombre,
                descripcion,
                activo
            FROM categorias
            WHERE activo = 1
            ORDER BY id
        `);

        res.json(rows);

    } catch (error) {
        console.error('Error al obtener categorías:', error);

        res.status(500).json({
            error: 'No se han podido obtener las categorías'
        });
    }
});

// ==========================================
// GET /api/categorias/admin
// Administrador: obtener todas las categorías
// ==========================================
router.get('/admin', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT
                id,
                nombre,
                descripcion,
                activo
            FROM categorias
            ORDER BY id
        `);

        res.json(rows);

    } catch (error) {
        console.error(
            'Error al obtener categorías para administración:',
            error
        );

        res.status(500).json({
            error: 'No se han podido obtener las categorías'
        });
    }
});

// ==========================================
// POST /api/categorias
// Administrador: crear categoría
// ==========================================
router.post('/', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const { nombre, descripcion } = req.body;

        if (typeof nombre !== 'string' || !nombre.trim()) {
            return res.status(400).json({
                error: 'El nombre de la categoría es obligatorio'
            });
        }

        if (
            descripcion !== undefined &&
            descripcion !== null &&
            typeof descripcion !== 'string'
        ) {
            return res.status(400).json({
                error: 'La descripción debe ser un texto'
            });
        }

        const nombreNormalizado = nombre.trim();

        const descripcionNormalizada =
            typeof descripcion === 'string' && descripcion.trim()
                ? descripcion.trim()
                : null;

        const [result] = await pool.query(`
            INSERT INTO categorias (nombre, descripcion)
            VALUES (?, ?)
        `, [
            nombreNormalizado,
            descripcionNormalizada
        ]);

        res.status(201).json({
            mensaje: 'Categoría creada correctamente',
            categoriaId: result.insertId
        });

    } catch (error) {
        console.error('Error al crear categoría:', error);

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                error: 'Ya existe una categoría con ese nombre'
            });
        }

        res.status(500).json({
            error: 'No se ha podido crear la categoría'
        });
    }
});

// ==========================================
// GET /api/categorias/:id
// Público: obtener categoría activa
// ==========================================
router.get('/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                error: 'El identificador de la categoría no es válido'
            });
        }

        const [rows] = await pool.query(`
            SELECT
                id,
                nombre,
                descripcion,
                activo
            FROM categorias
            WHERE id = ? AND activo = 1
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                error: 'Categoría no encontrada'
            });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error('Error al obtener categoría:', error);

        res.status(500).json({
            error: 'No se ha podido obtener la categoría'
        });
    }
});

// ==========================================
// PUT /api/categorias/:id
// Administrador: actualizar categoría
// ==========================================
router.put('/:id', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { nombre, descripcion } = req.body;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                error: 'El identificador de la categoría no es válido'
            });
        }

        if (typeof nombre !== 'string' || !nombre.trim()) {
            return res.status(400).json({
                error: 'El nombre de la categoría es obligatorio'
            });
        }

        if (
            descripcion !== undefined &&
            descripcion !== null &&
            typeof descripcion !== 'string'
        ) {
            return res.status(400).json({
                error: 'La descripción debe ser un texto'
            });
        }

        const descripcionNormalizada =
            typeof descripcion === 'string' && descripcion.trim()
                ? descripcion.trim()
                : null;

        const [result] = await pool.query(`
            UPDATE categorias
            SET nombre = ?, descripcion = ?
            WHERE id = ?
        `, [
            nombre.trim(),
            descripcionNormalizada,
            id
        ]);

        if (result.affectedRows === 0) {
            const [rows] = await pool.query(`
                SELECT id
                FROM categorias
                WHERE id = ?
            `, [id]);

            if (rows.length === 0) {
                return res.status(404).json({
                    error: 'Categoría no encontrada'
                });
            }
        }

        res.json({
            mensaje: 'Categoría actualizada correctamente'
        });

    } catch (error) {
        console.error('Error al actualizar categoría:', error);

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                error: 'Ya existe una categoría con ese nombre'
            });
        }

        res.status(500).json({
            error: 'No se ha podido actualizar la categoría'
        });
    }
});

// ==========================================
// DELETE /api/categorias/:id
// Administrador: baja lógica
// ==========================================
router.delete('/:id', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                error: 'El identificador de la categoría no es válido'
            });
        }

        const [result] = await pool.query(`
            UPDATE categorias
            SET activo = 0
            WHERE id = ? AND activo = 1
        `, [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'Categoría no encontrada o ya dada de baja'
            });
        }

        res.json({
            mensaje: 'Categoría dada de baja correctamente'
        });

    } catch (error) {
        console.error('Error al dar de baja categoría:', error);

        res.status(500).json({
            error: 'No se ha podido dar de baja la categoría'
        });
    }
});

// ==========================================
// PATCH /api/categorias/:id/reactivar
// Administrador: reactivar categoría
// ==========================================
router.patch('/:id/reactivar', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                error: 'El identificador de la categoría no es válido'
            });
        }

        const [result] = await pool.query(`
            UPDATE categorias
            SET activo = 1
            WHERE id = ? AND activo = 0
        `, [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'Categoría no encontrada o ya activa'
            });
        }

        res.json({
            mensaje: 'Categoría reactivada correctamente'
        });

    } catch (error) {
        console.error('Error al reactivar categoría:', error);

        res.status(500).json({
            error: 'No se ha podido reactivar la categoría'
        });
    }
});

module.exports = router;