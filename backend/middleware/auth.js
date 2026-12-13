const jwt = require('jsonwebtoken');
const pool = require('../db');

const {
    clasificarErrorDB
} = require('../utils/errores-db');


// ==========================================================================
// CONFIGURACIÓN DE AUTENTICACIÓN
// ==========================================================================

const ID_MAXIMO = 2147483647;

const ALGORITMOS_PERMITIDOS = [
    'HS256'
];


// ==========================================================================
// VALIDAR IDENTIFICADOR DE USUARIO
// ==========================================================================

const esIdUsuarioValido = (id) => {

    return (

        typeof id === 'number' &&

        Number.isSafeInteger(id) &&

        id > 0 &&

        id <= ID_MAXIMO

    );

};


// ==========================================================================
// VERIFICAR TOKEN DE AUTENTICACIÓN
// ==========================================================================

async function verificarToken(req, res, next) {

    res.setHeader(
        'Cache-Control',
        'no-store'
    );


    // ----------------------------------------------------------------------
    // Comprobar la cabecera de autorización
    // ----------------------------------------------------------------------

    const authHeader = req.headers.authorization;

    if (
        typeof authHeader !== 'string' ||
        !authHeader.startsWith('Bearer ')
    ) {

        return res.status(401).json({

            error: 'Token de autenticación no proporcionado'

        });

    }

    const token = authHeader.substring(7).trim();

    if (!token) {

        return res.status(401).json({

            error: 'Token de autenticación no proporcionado'

        });

    }


    // ----------------------------------------------------------------------
    // Comprobar la configuración del servidor
    // ----------------------------------------------------------------------

    if (!process.env.JWT_SECRET) {

        console.error(
            'JWT_SECRET no está configurado'
        );

        return res.status(500).json({

            error: 'Error de configuración del servidor'

        });

    }


    // ----------------------------------------------------------------------
    // Verificar el JWT independientemente de MariaDB
    // ----------------------------------------------------------------------

    let usuarioToken;

    try {

        usuarioToken = jwt.verify(

            token,

            process.env.JWT_SECRET,

            {
                algorithms: ALGORITMOS_PERMITIDOS
            }

        );

    } catch (error) {

        if (

            error instanceof jwt.JsonWebTokenError ||

            error instanceof jwt.TokenExpiredError ||

            error instanceof jwt.NotBeforeError

        ) {

            return res.status(401).json({

                error: 'Token inválido o caducado'

            });

        }

        console.error(
            'Error interno al verificar el token:',
            error.name
        );

        return res.status(500).json({

            error: 'No se ha podido verificar la autenticación'

        });

    }


    // ----------------------------------------------------------------------
    // Validar el identificador incluido en el token
    // ----------------------------------------------------------------------

    if (

        !usuarioToken ||

        typeof usuarioToken !== 'object' ||

        !esIdUsuarioValido(usuarioToken.id)

    ) {

        return res.status(401).json({

            error: 'El token no contiene un usuario válido'

        });

    }


    // ----------------------------------------------------------------------
    // Consultar el usuario real en MariaDB
    // ----------------------------------------------------------------------

    let usuarios;

    try {

        [usuarios] = await pool.execute(

            `
                SELECT
                    id,
                    rol,
                    activo
                FROM usuarios
                WHERE id = ?
                LIMIT 1
            `,

            [usuarioToken.id]

        );

    } catch (error) {

        const clasificacion =
            clasificarErrorDB(error);

        console.error(

            'Error de base de datos durante la autenticación:',

            clasificacion.codigo

        );

        if (clasificacion.estadoHttp === 503) {

            return res.status(503).json({

                error: clasificacion.mensaje

            });

        }

        return res.status(500).json({

            error: 'No se ha podido comprobar la autenticación'

        });

    }


    // ----------------------------------------------------------------------
    // Comprobar que el usuario existe y permanece activo
    // ----------------------------------------------------------------------

    if (

        usuarios.length === 0 ||

        Number(usuarios[0].activo) !== 1

    ) {

        return res.status(401).json({

            error: 'Usuario no encontrado o desactivado'

        });

    }


    // ----------------------------------------------------------------------
    // Asignar la identidad y el rol real del usuario
    // ----------------------------------------------------------------------

    req.usuario = {

        id: usuarios[0].id,

        rol: usuarios[0].rol

    };

    return next();

}


// ==========================================================================
// VERIFICAR PERMISOS DE ADMINISTRADOR
// ==========================================================================

function verificarAdmin(req, res, next) {

    res.setHeader(
        'Cache-Control',
        'no-store'
    );

    if (

        !req.usuario ||

        req.usuario.rol !== 'admin'

    ) {

        return res.status(403).json({

            error: 'No tienes permisos para realizar esta acción'

        });

    }

    return next();

}


// ==========================================================================
// EXPORTAR MIDDLEWARES
// ==========================================================================

module.exports = {

    verificarToken,

    verificarAdmin

};