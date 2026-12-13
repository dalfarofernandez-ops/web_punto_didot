
const express = require('express');
const router = express.Router();
const pool = require('../db');

const {
    verificarToken,
    verificarAdmin
} = require('../middleware/auth');


/* ==========================================================================
   ESTADÍSTICAS DEL PANEL DE ADMINISTRACIÓN
   ========================================================================== */

router.get(
    '/estadisticas',
    verificarToken,
    verificarAdmin,
    async (req, res) => {

        res.set('Cache-Control', 'no-store');

        try {

            /* 01 · OBTENER ESTADÍSTICAS */

            const [rows] = await pool.query(`

                SELECT

                    (
                        SELECT COUNT(*)
                        FROM libros l
                        JOIN autores a
                            ON a.id = l.autor_id
                        JOIN categorias c
                            ON c.id = l.categoria_id
                        WHERE l.activo = 1
                    ) AS totalLibros,

                    (
                        SELECT COUNT(*)
                        FROM usuarios
                        WHERE activo = 1
                    ) AS totalUsuarios,

                    (
                        SELECT COUNT(*)
                        FROM pedidos p
                        JOIN usuarios u
                            ON u.id = p.usuario_id
                    ) AS totalPedidos

            `);


            /* 02 · VALIDAR RESULTADOS */

            const resultado = rows[0];

            if (!resultado) {

                throw new Error(
                    'No se han obtenido las estadísticas'
                );

            }


            const estadisticas = {

                totalLibros: Number(resultado.totalLibros),

                totalUsuarios: Number(resultado.totalUsuarios),

                totalPedidos: Number(resultado.totalPedidos)

            };


            const datosValidos = Object.values(
                estadisticas
            ).every(valor =>

                Number.isSafeInteger(valor) &&
                valor >= 0

            );


            if (!datosValidos) {

                throw new Error(
                    'Las estadísticas obtenidas no son válidas'
                );

            }


            /* 03 · DEVOLVER ESTADÍSTICAS */

            return res.status(200).json(estadisticas);


        } catch (error) {

            /* 04 · GESTIONAR ERRORES */

            console.error(
                'Error al obtener estadísticas:',
                error.code || error.message
            );

            return res.status(500).json({

                error: 'No se han podido obtener las estadísticas del panel'

            });

        }

    }
);


module.exports = router;
