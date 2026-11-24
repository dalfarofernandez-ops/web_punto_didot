const express = require('express');
const router = express.Router();
const pool = require('../db');

router.get('/', async (req, res) => {
    const { libro_id, usuario_id } = req.query;

    try {

        const libroId = libro_id === undefined
            ? null
            : Number(libro_id);

        const usuarioId = usuario_id === undefined
            ? null
            : Number(usuario_id);

        if (
            (libroId !== null &&
                (!Number.isSafeInteger(libroId) || libroId <= 0)) ||
            (usuarioId !== null &&
                (!Number.isSafeInteger(usuarioId) || usuarioId <= 0))
        ) {
            return res.status(400).json({
                error: 'ID de libro o usuario no válido'
            });
        }

        const [rows] = await pool.query(`
            SELECT
                r.id,
                CONCAT(u.nombre, ' ', u.apellidos) AS usuario,
                l.titulo AS libro,
                r.puntuacion,
                r.comentario,
                r.fecha_registro
            FROM resenas r
            JOIN usuarios u ON u.id = r.usuario_id
            JOIN libros l ON l.id = r.libro_id
            WHERE (? IS NULL OR r.libro_id = ?)
            AND (? IS NULL OR r.usuario_id = ?)
            ORDER BY r.id
        `, [
            libroId,
            libroId,
            usuarioId,
            usuarioId
        ]);

        res.json(rows);

    } catch (error) {

        console.error('Error al obtener reseñas:', error);

        res.status(500).json({
            error: 'No se han podido obtener las reseñas'
        });

    }
});

module.exports = router;