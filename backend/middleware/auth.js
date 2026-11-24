const jwt = require('jsonwebtoken');
const pool = require('../db');

async function verificarToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            error: 'Token de autenticación no proporcionado'
        });
    }

    const token = authHeader.substring(7).trim();

    try {
        if (!process.env.JWT_SECRET) {
            console.error('JWT_SECRET no está configurado');

            return res.status(500).json({
                error: 'Error de configuración del servidor'
            });
        }

        const usuarioToken = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        if (
            !usuarioToken ||
            !Number.isInteger(Number(usuarioToken.id)) ||
            Number(usuarioToken.id) <= 0
        ) {
            return res.status(401).json({
                error: 'El token no contiene un usuario válido'
            });
        }

        const [usuarios] = await pool.execute(
            'SELECT id, rol, activo FROM usuarios WHERE id = ?',
            [usuarioToken.id]
        );

        if (
            usuarios.length === 0 ||
            Number(usuarios[0].activo) !== 1
        ) {
            return res.status(401).json({
                error: 'Usuario no encontrado o desactivado'
            });
        }

        req.usuario = {
            id: usuarios[0].id,
            rol: usuarios[0].rol
        };

        next();

    } catch (error) {
        return res.status(401).json({
            error: 'Token inválido o caducado'
        });
    }
}

function verificarAdmin(req, res, next) {
    if (!req.usuario || req.usuario.rol !== 'admin') {
        return res.status(403).json({
            error: 'No tienes permisos para realizar esta acción'
        });
    }

    next();
}

module.exports = {
    verificarToken,
    verificarAdmin
};