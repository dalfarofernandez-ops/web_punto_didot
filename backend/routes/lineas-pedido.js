const express = require('express');
const router = express.Router();
const pool = require('../db');
const {
    verificarToken,
    verificarAdmin
} = require('../middleware/auth');

// Obtener líneas de pedido (solo administradores)
router.get('/', verificarToken, verificarAdmin, async (req, res) => {

    const { pedido_id } = req.query;

    // Validar el ID del pedido si se proporciona
    let pedidoId = null;

    if (pedido_id !== undefined) {

        pedidoId = Number(pedido_id);

        if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
            return res.status(400).json({
                error: 'El identificador del pedido no es válido'
            });
        }

    }

    try {

        let consulta = `
            SELECT
                lp.id,
                lp.pedido_id,
                lp.libro_id,
                l.titulo AS libro,
                lp.cantidad,
                lp.precio_unitario
            FROM lineas_pedido lp
            JOIN pedidos p
                ON p.id = lp.pedido_id
            JOIN libros l
                ON l.id = lp.libro_id
        `;

        const parametros = [];

        // Si se especifica un pedido, filtrar por su ID
        if (pedidoId !== null) {
            consulta += ' WHERE lp.pedido_id = ?';
            parametros.push(pedidoId);
        }

        consulta += ' ORDER BY lp.id';

        const [rows] = await pool.query(consulta, parametros);

        res.json(rows);

    } catch (error) {

        console.error('Error al obtener líneas de pedido:', error);

        res.status(500).json({
            error: 'No se han podido obtener las líneas de pedido'
        });

    }

});

module.exports = router;