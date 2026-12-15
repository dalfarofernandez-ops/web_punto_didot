
const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs/promises');
const { randomUUID } = require('node:crypto');


// ==========================================================================
// CONFIGURACIÓN DE PORTADAS
// ==========================================================================

const DIRECTORIO_PORTADAS = path.resolve(
    __dirname,
    '../uploads/portadas'
);

const DIRECTORIO_TEMPORAL = path.resolve(
    __dirname,
    '../temporales/portadas'
);

const LIMITES_PORTADA = Object.freeze({

    TAMANO_MAXIMO: 5 * 1024 * 1024,

    PIXELES_MAXIMOS: 25000000,

    ANCHURA_MAXIMA: 1200,

    ALTURA_MAXIMA: 1600,

    CALIDAD_JPEG: 85,

    COMPRESION_PNG: 9,

    // Los formularios incluyen ISBN e-book y páginas; la edición añade
    // también la instantánea original para detectar conflictos.
    CAMPOS_MAXIMOS: 11,

    TAMANO_CAMPO_MAXIMO: 65535,

    PARTES_MAXIMAS: 12

});

const FORMATOS_PERMITIDOS = new Set([
    'image/jpeg',
    'image/png'
]);


// ==========================================================================
// ERRORES CONTROLADOS
// ==========================================================================

class ErrorPortada extends Error {

    constructor(mensaje, estado = 400) {

        super(mensaje);

        this.name = 'ErrorPortada';

        this.estadoHttp = estado;

    }

}


// ==========================================================================
// COMPROBAR RUTAS DE ARCHIVOS
// ==========================================================================

const esArchivoDelDirectorio = (ruta, directorio) => {

    if (
        typeof ruta !== 'string' ||
        !ruta
    ) {

        return false;

    }

    const rutaAbsoluta = path.resolve(ruta);

    return path.dirname(rutaAbsoluta) === directorio;

};


// ==========================================================================
// ELIMINACIÓN SEGURA DE ARCHIVOS
// ==========================================================================

const eliminarArchivoSeguro = async (ruta) => {

    if (!ruta) {

        return true;

    }

    const rutaPermitida =
        esArchivoDelDirectorio(
            ruta,
            DIRECTORIO_PORTADAS
        ) ||
        esArchivoDelDirectorio(
            ruta,
            DIRECTORIO_TEMPORAL
        );

    if (!rutaPermitida) {

        console.warn(
            'Se ha rechazado una eliminación fuera de los directorios permitidos'
        );

        return false;

    }

    try {

        await fs.unlink(ruta);

        return true;

    } catch (error) {

        if (error.code === 'ENOENT') {

            return true;

        }

        console.error(
            'No se ha podido eliminar el archivo de portada:',
            error.code || error.message
        );

        return false;

    }

};


// ==========================================================================
// OBTENER RUTA FÍSICA DE UNA PORTADA
// ==========================================================================

const obtenerRutaPortada = (portada) => {

    if (typeof portada !== 'string') {

        return null;

    }

    const formatoRuta =
        /^\/uploads\/portadas\/[a-zA-Z0-9._-]+\.(?:jpe?g|png)$/i;

    if (!formatoRuta.test(portada)) {

        return null;

    }

    const nombreArchivo = path.basename(portada);

    const rutaArchivo = path.resolve(
        DIRECTORIO_PORTADAS,
        nombreArchivo
    );

    if (
        !esArchivoDelDirectorio(
            rutaArchivo,
            DIRECTORIO_PORTADAS
        )
    ) {

        return null;

    }

    return rutaArchivo;

};


// ==========================================================================
// ELIMINAR UNA PORTADA MEDIANTE SU RUTA PÚBLICA
// ==========================================================================

const eliminarPortada = async (portada) => {

    const rutaArchivo = obtenerRutaPortada(portada);

    if (!rutaArchivo) {

        console.warn(
            'No se ha eliminado una portada con ruta no permitida'
        );

        return false;

    }

    return eliminarArchivoSeguro(rutaArchivo);

};


// ==========================================================================
// ELIMINAR UNA PORTADA RECIÉN SUBIDA
// ==========================================================================

const eliminarPortadaSubida = async (archivo) => {

    if (!archivo?.path) {

        return true;

    }

    return eliminarArchivoSeguro(archivo.path);

};


// ==========================================================================
// ALMACENAMIENTO TEMPORAL PRIVADO
// ==========================================================================

const storage = multer.diskStorage({

    destination: (req, file, cb) => {

        fs.mkdir(
            DIRECTORIO_TEMPORAL,
            { recursive: true }
        )
            .then(() => {

                cb(
                    null,
                    DIRECTORIO_TEMPORAL
                );

            })
            .catch(cb);

    },

    filename: (req, file, cb) => {

        try {

            const nombreTemporal =
                `temporal-${randomUUID()}.tmp`;

            cb(null, nombreTemporal);

        } catch (error) {

            cb(error);

        }

    }

});


// ==========================================================================
// CONFIGURACIÓN DE MULTER
// ==========================================================================

const upload = multer({

    storage,

    limits: {

        fileSize: LIMITES_PORTADA.TAMANO_MAXIMO,

        files: 1,

        fields: LIMITES_PORTADA.CAMPOS_MAXIMOS,

        fieldSize:
            LIMITES_PORTADA.TAMANO_CAMPO_MAXIMO,

        fieldNameSize: 100,

        parts: LIMITES_PORTADA.PARTES_MAXIMAS,

        headerPairs: 100

    },

    fileFilter: (req, file, cb) => {

        if (
            !FORMATOS_PERMITIDOS.has(file.mimetype)
        ) {

            return cb(
                new ErrorPortada(
                    'Solo se permiten imágenes JPG o PNG'
                )
            );

        }

        return cb(null, true);

    }

});


// ==========================================================================
// TRATAMIENTO DE ERRORES DE MULTER
// ==========================================================================

const responderErrorSubida = (error, res) => {

    if (error instanceof ErrorPortada) {

        return res.status(error.estadoHttp).json({

            error: error.message

        });

    }

    if (error instanceof multer.MulterError) {

        const mensajes = {

            LIMIT_FILE_SIZE:
                'La imagen no puede superar los 5 MB',

            LIMIT_FILE_COUNT:
                'Solo se permite una portada por libro',

            LIMIT_FIELD_COUNT:
                'Se han enviado demasiados campos',

            LIMIT_FIELD_VALUE:
                'Uno de los campos supera el tamaño permitido',

            LIMIT_FIELD_KEY:
                'El nombre de un campo no es válido',

            LIMIT_PART_COUNT:
                'La petición contiene demasiadas partes',

            LIMIT_UNEXPECTED_FILE:
                'El archivo enviado no está permitido'

        };

        return res.status(400).json({

            error: mensajes[error.code] ||
                'Error al subir la imagen'

        });

    }

    if (
        [
            'Unexpected end of form',
            'Malformed part header',
            'Multipart: Boundary not found'
        ].includes(error.message)
    ) {

        return res.status(400).json({

            error: 'Los datos del formulario no son válidos'

        });

    }

    console.error(
        'Error interno durante la subida de portada:',
        error.code || error.message
    );

    return res.status(500).json({

        error: 'No se ha podido almacenar la imagen'

    });

};


// ==========================================================================
// VALIDACIÓN Y PROCESAMIENTO MEDIANTE SHARP
// ==========================================================================

const procesarPortada = async (archivo) => {

    const archivoOriginal = archivo.path;

    let archivoProcesado = null;

    let archivoDefinitivo = null;

    let publicado = false;

    let completado = false;

    try {

        if (
            !esArchivoDelDirectorio(
                archivoOriginal,
                DIRECTORIO_TEMPORAL
            )
        ) {

            throw new Error(
                'Ruta temporal de portada no válida'
            );

        }


        // ------------------------------------------------------------------
        // Validar el tamaño real del archivo
        // ------------------------------------------------------------------

        const estadisticasOriginal =
            await fs.stat(archivoOriginal);

        if (
            estadisticasOriginal.size === 0 ||
            estadisticasOriginal.size >
                LIMITES_PORTADA.TAMANO_MAXIMO
        ) {

            throw new ErrorPortada(
                'El tamaño de la imagen no es válido'
            );

        }


        // ------------------------------------------------------------------
        // Leer los metadatos reales
        // ------------------------------------------------------------------

        let metadata;

        try {

            metadata = await sharp(
                archivoOriginal,
                {

                    limitInputPixels:
                        LIMITES_PORTADA.PIXELES_MAXIMOS,

                    failOn: 'warning'

                }
            ).metadata();

        } catch (error) {

            throw new ErrorPortada(
                'La imagen no es válida o supera las dimensiones permitidas'
            );

        }


        // ------------------------------------------------------------------
        // Comprobar el formato real
        // ------------------------------------------------------------------

        if (
            !['jpeg', 'png'].includes(metadata.format)
        ) {

            throw new ErrorPortada(
                'El archivo debe ser una imagen JPG o PNG válida'
            );

        }

        const mimeReal =
            metadata.format === 'jpeg'
                ? 'image/jpeg'
                : 'image/png';

        if (archivo.mimetype !== mimeReal) {

            throw new ErrorPortada(
                'El tipo de archivo no coincide con el formato real de la imagen'
            );

        }


        // ------------------------------------------------------------------
        // Comprobar las dimensiones
        // ------------------------------------------------------------------

        if (
            !Number.isSafeInteger(metadata.width) ||
            !Number.isSafeInteger(metadata.height) ||
            metadata.width <= 0 ||
            metadata.height <= 0 ||
            metadata.width * metadata.height >
                LIMITES_PORTADA.PIXELES_MAXIMOS
        ) {

            throw new ErrorPortada(
                'Las dimensiones de la imagen no son válidas o son demasiado grandes'
            );

        }


        // ------------------------------------------------------------------
        // Rechazar imágenes con múltiples páginas
        // ------------------------------------------------------------------

        if (
            metadata.pages &&
            metadata.pages > 1
        ) {

            throw new ErrorPortada(
                'Solo se permiten imágenes estáticas'
            );

        }


        // ------------------------------------------------------------------
        // Generar un nombre independiente del nombre original
        // ------------------------------------------------------------------

        const extension =
            metadata.format === 'jpeg'
                ? '.jpg'
                : '.png';

        const nombreDefinitivo =
            `portada-${randomUUID()}${extension}`;

        archivoProcesado = path.join(
            DIRECTORIO_TEMPORAL,
            nombreDefinitivo
        );

        archivoDefinitivo = path.join(
            DIRECTORIO_PORTADAS,
            nombreDefinitivo
        );


        // ------------------------------------------------------------------
        // Decodificar y reconstruir la imagen
        // ------------------------------------------------------------------

        let imagen = sharp(
            archivoOriginal,
            {

                limitInputPixels:
                    LIMITES_PORTADA.PIXELES_MAXIMOS,

                failOn: 'warning'

            }
        )
            .rotate()
            .resize({

                width:
                    LIMITES_PORTADA.ANCHURA_MAXIMA,

                height:
                    LIMITES_PORTADA.ALTURA_MAXIMA,

                fit: 'inside',

                withoutEnlargement: true

            });

        if (metadata.format === 'jpeg') {

            imagen = imagen.jpeg({

                quality:
                    LIMITES_PORTADA.CALIDAD_JPEG,

                mozjpeg: true

            });

        } else {

            imagen = imagen.png({

                compressionLevel:
                    LIMITES_PORTADA.COMPRESION_PNG

            });

        }

        let resultado;

        try {

            resultado = await imagen.toBuffer({

                resolveWithObject: true

            });

        } catch (error) {

            throw new ErrorPortada(
                'La imagen está dañada o no se ha podido decodificar'
            );

        }


        // ------------------------------------------------------------------
        // Validar el resultado del procesamiento
        // ------------------------------------------------------------------

        if (
            resultado.info.format !== metadata.format ||
            resultado.info.width <= 0 ||
            resultado.info.height <= 0 ||
            resultado.info.width >
                LIMITES_PORTADA.ANCHURA_MAXIMA ||
            resultado.info.height >
                LIMITES_PORTADA.ALTURA_MAXIMA ||
            resultado.data.length === 0 ||
            resultado.data.length >
                LIMITES_PORTADA.TAMANO_MAXIMO
        ) {

            throw new ErrorPortada(
                'La imagen procesada supera los límites permitidos'
            );

        }


        // ------------------------------------------------------------------
        // Guardar primero en el directorio privado
        // ------------------------------------------------------------------

        await fs.writeFile(
            archivoProcesado,
            resultado.data,
            { flag: 'wx' }
        );


        // ------------------------------------------------------------------
        // Preparar el directorio público
        // ------------------------------------------------------------------

        await fs.mkdir(
            DIRECTORIO_PORTADAS,
            { recursive: true }
        );


        // ------------------------------------------------------------------
        // Publicar la imagen validada sin sobrescribir archivos
        // ------------------------------------------------------------------

        await fs.link(
            archivoProcesado,
            archivoDefinitivo
        );

        publicado = true;


        // ------------------------------------------------------------------
        // Actualizar los datos utilizados por las rutas de libros
        // ------------------------------------------------------------------

        archivo.destination = DIRECTORIO_PORTADAS;

        archivo.filename = nombreDefinitivo;

        archivo.path = archivoDefinitivo;

        archivo.mimetype = mimeReal;

        archivo.size = resultado.data.length;

        completado = true;

        return archivo;

    } finally {


        // ------------------------------------------------------------------
        // Limpiar los archivos temporales
        // ------------------------------------------------------------------

        await eliminarArchivoSeguro(
            archivoOriginal
        );

        await eliminarArchivoSeguro(
            archivoProcesado
        );


        // ------------------------------------------------------------------
        // Limpiar una publicación incompleta
        // ------------------------------------------------------------------

        if (
            publicado &&
            !completado
        ) {

            await eliminarArchivoSeguro(
                archivoDefinitivo
            );

        }

    }

};


// ==========================================================================
// MIDDLEWARE DE SUBIDA DE PORTADAS
// ==========================================================================

const subirPortada = (req, res, next) => {

    upload.single('portada')(
        req,
        res,
        async (error) => {

            if (error) {

                await eliminarPortadaSubida(
                    req.file
                );

                return responderErrorSubida(
                    error,
                    res
                );

            }


            // --------------------------------------------------------------
            // Permitir editar un libro sin cambiar su portada
            // --------------------------------------------------------------

            if (!req.file) {

                return next();

            }


            // --------------------------------------------------------------
            // Validar y procesar la portada
            // --------------------------------------------------------------

            try {

                await procesarPortada(
                    req.file
                );

            } catch (errorProcesamiento) {

                if (
                    errorProcesamiento instanceof ErrorPortada
                ) {

                    return res
                        .status(errorProcesamiento.estadoHttp)
                        .json({

                            error:
                                errorProcesamiento.message

                        });

                }

                console.error(
                    'Error interno al procesar la portada:',
                    errorProcesamiento.code ||
                    errorProcesamiento.message
                );

                return res.status(500).json({

                    error: 'No se ha podido procesar o almacenar la imagen'

                });

            }

            return next();

        }
    );

};


// ==========================================================================
// EXPORTAR FUNCIONES
// ==========================================================================

module.exports = {

    subirPortada,

    eliminarPortadaSubida,

    eliminarPortada,

    obtenerRutaPortada

};
