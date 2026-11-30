const express = require('express');
const router = express.Router();
const pool = require('../db');
const multer = require('multer');
const path = require('path');
const fs = require('fs/promises');
const sharp = require('sharp');
const storage = multer.diskStorage({

    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../uploads/portadas'));
    },

    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();
        const nombreUnico = `portada-${Date.now()}-${Math.round(Math.random() * 1E9)}${extension}`;

        cb(null, nombreUnico);
    }

});

const upload = multer({
    storage: storage,

    limits: {
        fileSize: 5 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {

        const formatosPermitidos = ['image/jpeg', 'image/png'];

        if (formatosPermitidos.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Solo se permiten imágenes JPG o PNG'));
        }

    }
});

const subirPortada = (req, res, next) => {
    upload.single('portada')(req, res, async (error) => {

        if (error instanceof multer.MulterError) {
            return res.status(400).json({
                error: error.code === 'LIMIT_FILE_SIZE'
                    ? 'La imagen no puede superar los 5 MB'
                    : 'Error al subir la imagen'
            });
        }

        if (error) {
            return res.status(400).json({
                error: error.message
            });
        }

        // Si no se ha seleccionado una imagen, continuamos.
        // Permite editar libros conservando su portada.
        if (!req.file) {
            return next();
        }

        const archivoOriginal = req.file.path;
        const archivoTemporal = `${archivoOriginal}.procesado`;

        try {

            // Leer los metadatos reales de la imagen
            const metadata = await sharp(archivoOriginal).metadata();

            // Comprobar formato real
            if (!['jpeg', 'png'].includes(metadata.format)) {
                await fs.unlink(archivoOriginal);

                return res.status(400).json({
                    error: 'El archivo debe ser una imagen JPG o PNG válida'
                });
            }

            // Comprobar dimensiones y evitar imágenes excesivamente grandes
            if (
                !metadata.width ||
                !metadata.height ||
                metadata.width * metadata.height > 25000000
            ) {
                await fs.unlink(archivoOriginal);

                return res.status(400).json({
                    error: 'Las dimensiones de la imagen no son válidas o son demasiado grandes'
                });
            }

            // Decodificar y reconstruir la imagen
            if (metadata.format === 'jpeg') {

                await sharp(archivoOriginal)
                    .rotate()
                    .resize({
                        width: 1200,
                        height: 1600,
                        fit: 'inside',
                        withoutEnlargement: true
                    })
                    .jpeg({
                        quality: 85,
                        mozjpeg: true
                    })
                    .toFile(archivoTemporal);

            } else {

                await sharp(archivoOriginal)
                    .rotate()
                    .resize({
                        width: 1200,
                        height: 1600,
                        fit: 'inside',
                        withoutEnlargement: true
                    })
                    .png({
                        compressionLevel: 9
                    })
                    .toFile(archivoTemporal);

            }

            // Sustituir la subida original por la imagen procesada
            await fs.unlink(archivoOriginal);
            await fs.rename(archivoTemporal, archivoOriginal);

            // Actualizar el MIME según el formato procesado
            req.file.mimetype = metadata.format === 'jpeg'
                ? 'image/jpeg'
                : 'image/png';

            req.file.size = (await fs.stat(archivoOriginal)).size;

            next();

        } catch (error) {

            // Limpiar archivos en caso de error
            for (const ruta of [archivoOriginal, archivoTemporal]) {
                try {
                    await fs.unlink(ruta);
                } catch (errorArchivo) {
                    if (errorArchivo.code !== 'ENOENT') {
                        console.error('Error al eliminar archivo:', errorArchivo);
                    }
                }
            }

            console.error('Error al procesar la imagen:', error);

            return res.status(400).json({
                error: 'La imagen no es válida o no se ha podido procesar'
            });

        }

    });
};

const {
    verificarToken,
    verificarAdmin
} = require('../middleware/auth');

router.get('/', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT
                l.id,
                l.titulo,
                l.isbn,
                l.descripcion,
                l.precio,
                l.stock,
                l.portada,
                l.fecha_publicacion,
                l.autor_id,
                CONCAT(a.nombre, ' ', a.apellidos) AS autor,
                c.nombre AS categoria
            FROM libros l
            JOIN autores a ON a.id = l.autor_id
            JOIN categorias c ON c.id = l.categoria_id
            WHERE l.activo = 1
            ORDER BY l.id
        `);

        res.json(rows);

    } catch (error) {
        console.error('Error al obtener libros:', error);

        res.status(500).json({
            error: 'No se han podido obtener los libros'
        });
    }
});

router.get('/admin',verificarToken,verificarAdmin,async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT
                l.id,
                l.titulo,
                l.isbn,
                l.descripcion,
                l.precio,
                l.stock,
                l.portada,
                l.fecha_publicacion,
                l.activo,
                l.autor_id,
                l.categoria_id,
                CONCAT(a.nombre, ' ', a.apellidos) AS autor,
                c.nombre AS categoria
            FROM libros l
            JOIN autores a ON a.id = l.autor_id
            JOIN categorias c ON c.id = l.categoria_id
            ORDER BY l.id
        `);

        res.json(rows);

    } catch (error) {
        console.error('Error al obtener los libros para administración:', error);

        res.status(500).json({
            error: 'No se han podido obtener los libros'
        });
    }
});

// Crear un libro desde administración
router.post('/', verificarToken, verificarAdmin, subirPortada, async (req, res) => {

    // Elimina la portada subida si la creación del libro falla
    const eliminarPortadaSubida = async () => {
        if (req.file?.path) {
            try {
                await fs.unlink(req.file.path);
            } catch (error) {
                if (error.code !== 'ENOENT') {
                    console.error('No se pudo eliminar la portada subida:', error);
                }
            }
        }
    };

    try {

        const {
            titulo,
            isbn,
            descripcion,
            precio,
            stock,
            fecha_publicacion,
            autor_id,
            categoria_id
        } = req.body;

        const precioNumero = Number(precio);
        const stockNumero = Number(stock);

        if (
            typeof titulo !== 'string' ||
            !titulo.trim() ||
            titulo.trim().length > 200 ||
            typeof isbn !== 'string' ||
            !isbn.trim() ||
            typeof descripcion !== 'string' ||
            !req.file ||
            (fecha_publicacion !== undefined &&
                fecha_publicacion !== null &&
                fecha_publicacion !== '' &&
                (typeof fecha_publicacion !== 'string' ||
                    !/^\d{4}-\d{2}-\d{2}$/.test(fecha_publicacion))) ||
            precio === undefined ||
            typeof precio !== 'string' ||
            precio.trim() === '' ||
            !Number.isFinite(precioNumero) ||
            precioNumero < 0 ||
            stock === undefined ||
            typeof stock !== 'string' ||
            stock.trim() === '' ||
            !Number.isInteger(stockNumero) ||
            stockNumero < 0 ||
            !Number.isInteger(Number(autor_id)) ||
            Number(autor_id) <= 0 ||
            !Number.isInteger(Number(categoria_id)) ||
            Number(categoria_id) <= 0
        ) {
            await eliminarPortadaSubida();

            return res.status(400).json({
                error: 'Los datos del libro no son válidos'
            });
        }

        const isbnNormalizado = isbn.trim().replace(/[-\s]/g, '');

        if (!/^(?:\d{10}|\d{13})$/.test(isbnNormalizado)) {
            await eliminarPortadaSubida();

            return res.status(400).json({
                error: 'El ISBN debe tener 10 o 13 dígitos'
            });
        }

        const [librosExistentes] = await pool.query(
            'SELECT id FROM libros WHERE isbn = ?',
            [isbnNormalizado]
        );

        if (librosExistentes.length > 0) {
            await eliminarPortadaSubida();

            return res.status(409).json({
                error: 'Ya existe un libro con ese ISBN'
            });
        }

        const [autores] = await pool.query(
            'SELECT id FROM autores WHERE id = ? AND activo = 1',
            [Number(autor_id)]
        );

        const [categorias] = await pool.query(
            'SELECT id FROM categorias WHERE id = ? AND activo = 1',
            [Number(categoria_id)]
        );

        if (autores.length === 0 || categorias.length === 0) {
            await eliminarPortadaSubida();

            return res.status(400).json({
                error: 'El autor o la categoría no existen o están inactivos'
            });
        }

        const [resultado] = await pool.query(`
            INSERT INTO libros (
                titulo,
                isbn,
                descripcion,
                precio,
                stock,
                portada,
                fecha_publicacion,
                autor_id,
                categoria_id
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            titulo.trim(),
            isbnNormalizado,
            descripcion.trim(),
            precioNumero,
            stockNumero,
            `/uploads/portadas/${req.file.filename}`,
            fecha_publicacion || null,
            Number(autor_id),
            Number(categoria_id)
        ]);

        return res.status(201).json({
            mensaje: 'Libro creado correctamente',
            libroId: resultado.insertId
        });

    } catch (error) {
        console.error('Error al crear el libro:', error);

        await eliminarPortadaSubida();

        return res.status(500).json({
            error: 'No se ha podido crear el libro'
        });
    }

});

// Obtener un libro por ID desde administración
router.get('/:id/admin', verificarToken, verificarAdmin, async (req, res) => {

    const libroId = Number(req.params.id);

    if (!Number.isInteger(libroId) || libroId <= 0) {
        return res.status(400).json({
            error: 'El identificador del libro no es válido'
        });
    }

    try {
        const [rows] = await pool.query(`
            SELECT
                l.id,
                l.titulo,
                l.isbn,
                l.descripcion,
                l.precio,
                l.stock,
                l.portada,
                l.fecha_publicacion,
                l.activo,
                l.autor_id,
                l.categoria_id,
                CONCAT(a.nombre, ' ', a.apellidos) AS autor,
                c.nombre AS categoria
            FROM libros l
            JOIN autores a ON a.id = l.autor_id
            JOIN categorias c ON c.id = l.categoria_id
            WHERE l.id = ?
        `, [libroId]);

        if (rows.length === 0) {
            return res.status(404).json({
                error: 'Libro no encontrado'
            });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error('Error al obtener el libro desde administración:', error);

        res.status(500).json({
            error: 'No se ha podido obtener el libro'
        });
    }
});

router.get('/:id', async (req, res) => {

    const libroId = Number(req.params.id);

    if (!Number.isInteger(libroId) || libroId <= 0) {
        return res.status(400).json({
            error: 'El identificador del libro no es válido'
        });
    }

    try {
        const [rows] = await pool.query(`
            SELECT
                l.id,
                l.titulo,
                l.isbn,
                l.descripcion,
                l.precio,
                l.stock,
                l.portada,
                l.fecha_publicacion,
                l.activo,
                l.autor_id,
                l.categoria_id,
                CONCAT(a.nombre, ' ', a.apellidos) AS autor,
                c.nombre AS categoria
            FROM libros l
            JOIN autores a ON a.id = l.autor_id
            JOIN categorias c ON c.id = l.categoria_id
            WHERE l.id = ? AND l.activo = 1
        `, [libroId]);

        if (rows.length === 0) {
            return res.status(404).json({
                error: 'Libro no encontrado'
            });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error('Error al obtener el libro:', error);

        res.status(500).json({
            error: 'No se ha podido obtener el libro'
        });
    }
});

// Actualizar un libro desde administración
router.put('/:id', verificarToken, verificarAdmin, subirPortada, async (req, res) => {

    const libroId = Number(req.params.id);

    // Elimina la nueva portada si la actualización falla
    const eliminarPortadaSubida = async () => {
        if (req.file?.path) {
            try {
                await fs.unlink(req.file.path);
            } catch (error) {
                if (error.code !== 'ENOENT') {
                    console.error('No se pudo eliminar la nueva portada:', error);
                }
            }
        }
    };

    if (!Number.isInteger(libroId) || libroId <= 0) {
        await eliminarPortadaSubida();

        return res.status(400).json({
            error: 'El identificador del libro no es válido'
        });
    }

    let actualizacionCorrecta = false;
    let portadaAnterior = null;
    let portadaFinal = null;

    try {
        const {
            titulo,
            isbn,
            descripcion,
            precio,
            stock,
            fecha_publicacion,
            autor_id,
            categoria_id
        } = req.body;

        const precioNumero = Number(precio);
        const stockNumero = Number(stock);

        if (
            typeof titulo !== 'string' ||
            !titulo.trim() ||
            titulo.trim().length > 200 ||
            typeof isbn !== 'string' ||
            !isbn.trim() ||
            typeof descripcion !== 'string' ||
            precio === undefined ||
            typeof precio !== 'string' ||
            precio.trim() === '' ||
            !Number.isFinite(precioNumero) ||
            precioNumero < 0 ||
            stock === undefined ||
            typeof stock !== 'string' ||
            stock.trim() === '' ||
            !Number.isInteger(stockNumero) ||
            stockNumero < 0 ||
            !Number.isInteger(Number(autor_id)) ||
            Number(autor_id) <= 0 ||
            !Number.isInteger(Number(categoria_id)) ||
            Number(categoria_id) <= 0 ||
            (fecha_publicacion !== undefined &&
                fecha_publicacion !== null &&
                fecha_publicacion !== '' &&
                (typeof fecha_publicacion !== 'string' ||
                    !/^\d{4}-\d{2}-\d{2}$/.test(fecha_publicacion)))
        ) {
            await eliminarPortadaSubida();

            return res.status(400).json({
                error: 'Los datos del libro no son válidos'
            });
        }

        const isbnNormalizado = isbn.trim().replace(/[-\s]/g, '');

        if (!/^(?:\d{10}|\d{13})$/.test(isbnNormalizado)) {
            await eliminarPortadaSubida();

            return res.status(400).json({
                error: 'El ISBN debe tener 10 o 13 dígitos'
            });
        }

        const [librosActuales] = await pool.query(
            'SELECT portada FROM libros WHERE id = ?',
            [libroId]
        );

        if (librosActuales.length === 0) {
            await eliminarPortadaSubida();

            return res.status(404).json({
                error: 'Libro no encontrado'
            });
        }

        portadaAnterior = librosActuales[0].portada;

        const [autores] = await pool.query(
            'SELECT id FROM autores WHERE id = ? AND activo = 1',
            [Number(autor_id)]
        );

        const [categorias] = await pool.query(
            'SELECT id FROM categorias WHERE id = ? AND activo = 1',
            [Number(categoria_id)]
        );

        if (autores.length === 0 || categorias.length === 0) {
            await eliminarPortadaSubida();

            return res.status(400).json({
                error: 'El autor o la categoría no existen o están inactivos'
            });
        }

        const [librosExistentes] = await pool.query(
            'SELECT id FROM libros WHERE isbn = ? AND id != ?',
            [isbnNormalizado, libroId]
        );

        if (librosExistentes.length > 0) {
            await eliminarPortadaSubida();

            return res.status(409).json({
                error: 'Ya existe otro libro con ese ISBN'
            });
        }

        portadaFinal = req.file
            ? `/uploads/portadas/${req.file.filename}`
            : portadaAnterior;

        const [result] = await pool.query(`
            UPDATE libros
            SET
                titulo = ?,
                isbn = ?,
                descripcion = ?,
                precio = ?,
                stock = ?,
                portada = ?,
                fecha_publicacion = ?,
                autor_id = ?,
                categoria_id = ?
            WHERE id = ?
        `, [
            titulo.trim(),
            isbnNormalizado,
            descripcion.trim(),
            precioNumero,
            stockNumero,
            portadaFinal,
            fecha_publicacion || null,
            Number(autor_id),
            Number(categoria_id),
            libroId
        ]);

        if (result.affectedRows === 0) {
            await eliminarPortadaSubida();

            return res.status(404).json({
                error: 'Libro no encontrado'
            });
        }

        actualizacionCorrecta = true;

        // Eliminar la portada anterior si ya no la utiliza ningún otro libro
        if (
            req.file &&
            portadaAnterior &&
            portadaAnterior !== portadaFinal &&
            portadaAnterior.startsWith('/uploads/portadas/')
        ) {
            const [otrosLibros] = await pool.query(
                'SELECT id FROM libros WHERE portada = ? AND id != ?',
                [portadaAnterior, libroId]
            );

            if (otrosLibros.length === 0) {
                const nombreArchivo = path.basename(portadaAnterior);

                const rutaArchivo = path.join(
                    __dirname,
                    '../uploads/portadas',
                    nombreArchivo
                );

                try {
                    await fs.unlink(rutaArchivo);
                } catch (error) {
                    if (error.code !== 'ENOENT') {
                        console.error('No se pudo eliminar la portada antigua:', error);
                    }
                }
            }
        }

        return res.json({
            mensaje: 'Libro actualizado correctamente'
        });

    } catch (error) {
        console.error('Error al actualizar el libro:', error);

        if (!actualizacionCorrecta) {
            await eliminarPortadaSubida();
        }

        return res.status(500).json({
            error: 'No se ha podido actualizar el libro'
        });
    }
});

router.delete('/:id',verificarToken,verificarAdmin,async (req, res) => {

    const libroId = Number(req.params.id);

    if (!Number.isInteger(libroId) || libroId <= 0) {
        return res.status(400).json({
            error: 'El identificador del libro no es válido'
        });
    }

    try {
        const [result] = await pool.query(
            'UPDATE libros SET activo = 0 WHERE id = ? AND activo = 1',
            [libroId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'Libro no encontrado o ya eliminado'
            });
        }

        res.json({
            mensaje: 'Libro eliminado correctamente'
        });

    } catch (error) {
        console.error('Error al eliminar el libro:', error);

        res.status(500).json({
            error: 'No se ha podido eliminar el libro'
        });
    }
});

router.patch('/:id/reactivar',verificarToken,verificarAdmin,async (req, res) => {

    const libroId = Number(req.params.id);

    if (!Number.isInteger(libroId) || libroId <= 0) {
        return res.status(400).json({
            error: 'El identificador del libro no es válido'
        });
    }

    try {
        const [result] = await pool.query(
            'UPDATE libros SET activo = 1 WHERE id = ? AND activo = 0',
            [libroId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'Libro no encontrado o ya activo'
            });
        }

        res.json({
            mensaje: 'Libro reactivado correctamente'
        });

    } catch (error) {
        console.error('Error al reactivar el libro:', error);

        res.status(500).json({
            error: 'No se ha podido reactivar el libro'
        });
    }
});

module.exports = router;