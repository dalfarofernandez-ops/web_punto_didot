// ==========================================================================
// PUNTO DIDOT
// CLASIFICACIÓN CENTRALIZADA DE ERRORES DE BASE DE DATOS
// ==========================================================================


// ==========================================================================
// ERRORES DE DISPONIBILIDAD
// ==========================================================================

const ERRORES_DISPONIBILIDAD = new Set([

    'ECONNREFUSED',
    'ECONNRESET',
    'ECONNABORTED',
    'ETIMEDOUT',
    'EPIPE',
    'EHOSTUNREACH',
    'ENETUNREACH',
    'EAI_AGAIN',
    'PROTOCOL_CONNECTION_LOST',
    'PROTOCOL_SEQUENCE_TIMEOUT',
    'ER_CON_COUNT_ERROR',
    'ER_SERVER_SHUTDOWN',
    'ER_TOO_MANY_USER_CONNECTIONS',
    'ER_USER_LIMIT_REACHED'

]);


// ==========================================================================
// ERRORES DE CONCURRENCIA
// ==========================================================================

const ERRORES_CONCURRENCIA = new Set([

    'ER_LOCK_DEADLOCK',
    'ER_LOCK_WAIT_TIMEOUT'

]);


// ==========================================================================
// OBTENER EL CÓDIGO DE ERROR
// ==========================================================================

const obtenerCodigoError = (error) => {

    return typeof error?.code === 'string'
        ? error.code
        : 'DESCONOCIDO';

};


// ==========================================================================
// COMPROBAR ERRORES DE DISPONIBILIDAD
// ==========================================================================

const esErrorDisponibilidad = (error) => {

    return ERRORES_DISPONIBILIDAD.has(
        obtenerCodigoError(error)
    );

};


// ==========================================================================
// COMPROBAR ERRORES DE CONCURRENCIA
// ==========================================================================

const esErrorConcurrencia = (error) => {

    return ERRORES_CONCURRENCIA.has(
        obtenerCodigoError(error)
    );

};


// ==========================================================================
// CLASIFICAR ERROR DE BASE DE DATOS
// ==========================================================================

const clasificarErrorDB = (error) => {

    const codigo = obtenerCodigoError(error);


    // ----------------------------------------------------------------------
    // Servicio temporalmente no disponible
    // ----------------------------------------------------------------------

    if (esErrorDisponibilidad(error)) {

        return {

            codigo,
            tipo: 'disponibilidad',
            estadoHttp: 503,
            mensaje:
                'El servicio no está disponible temporalmente. Inténtalo más tarde.'

        };

    }


    // ----------------------------------------------------------------------
    // Conflictos concurrentes
    // ----------------------------------------------------------------------

    if (esErrorConcurrencia(error)) {

        return {

            codigo,
            tipo: 'concurrencia',
            estadoHttp: 409,
            mensaje:
                'Se ha producido un conflicto concurrente. Recarga los datos antes de volver a intentarlo.'

        };

    }


    // ----------------------------------------------------------------------
    // Registro duplicado
    // ----------------------------------------------------------------------

    if (codigo === 'ER_DUP_ENTRY') {

        return {

            codigo,
            tipo: 'duplicado',
            estadoHttp: 409,
            mensaje:
                'Ya existe un registro con esos datos'

        };

    }


    // ----------------------------------------------------------------------
    // Referencia inexistente
    // ----------------------------------------------------------------------

    if (codigo === 'ER_NO_REFERENCED_ROW_2') {

        return {

            codigo,
            tipo: 'referencia',
            estadoHttp: 400,
            mensaje:
                'Uno de los registros relacionados no existe'

        };

    }


    // ----------------------------------------------------------------------
    // Registro con dependencias
    // ----------------------------------------------------------------------

    if (codigo === 'ER_ROW_IS_REFERENCED_2') {

        return {

            codigo,
            tipo: 'dependencia',
            estadoHttp: 409,
            mensaje:
                'No se puede realizar la operación porque existen registros relacionados'

        };

    }


    // ----------------------------------------------------------------------
    // Error interno o desconocido
    // ----------------------------------------------------------------------

    return {

        codigo,
        tipo: 'interno',
        estadoHttp: 500,
        mensaje:
            'No se ha podido completar la operación'

    };

};


// ==========================================================================
// EXPORTAR FUNCIONES
// ==========================================================================

module.exports = {

    obtenerCodigoError,
    esErrorDisponibilidad,
    esErrorConcurrencia,
    clasificarErrorDB

};