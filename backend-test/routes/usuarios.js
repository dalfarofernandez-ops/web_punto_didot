const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const {verificarToken,verificarAdmin} = require('../middleware/auth');
const rateLimit = require('express-rate-limit');

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    limit: 5, // Máximo 5 intentos fallidos
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: {
        error: 'Demasiados intentos de inicio de sesión. Inténtalo de nuevo dentro de 15 minutos.'
    }
});

router.get('/',verificarToken,verificarAdmin,async (req, res) => {
    const { rol } = req.query;

    try {
        const [rows] = await pool.query(`
            SELECT
                id,
                nombre,
                apellidos,
                email,
                rol,
                fecha_registro
            FROM usuarios
            WHERE activo = 1
            AND (? IS NULL OR rol = ?)
            ORDER BY id
        `, [
            rol ?? null,
            rol ?? null
        ]);

        res.json(rows);
    } catch (error) {
        console.error('Error al obtener usuarios:', error);

        res.status(500).json({
            error: 'No se han podido obtener los usuarios'
        });
    }
});

router.get('/perfil', verificarToken, async (req, res) => {
    try {
        const [usuarios] = await pool.query(
            `SELECT id, nombre, apellidos, email, rol
            FROM usuarios
            WHERE id = ? AND activo = 1`,
            [req.usuario.id]
        );

        if (usuarios.length === 0) {
            return res.status(404).json({
                error: 'No se ha encontrado el usuario'
            });
        }

        res.json({
            usuario: usuarios[0]
        });

    } catch (error) {
        console.error('Error al consultar el perfil:', error);

        res.status(500).json({
            error: 'No se ha podido cargar el perfil'
        });
    }
});

router.get('/admin',verificarToken,verificarAdmin, async (req, res) => {

    try {

        const [rows] = await pool.query(`
            SELECT
                id,
                nombre,
                apellidos,
                email,
                rol,
                fecha_registro,
                activo
            FROM usuarios
            ORDER BY id
        `);

        res.json(rows);

    } catch (error) {

        console.error(
            'Error al obtener usuarios para administración:',
            error
        );

        res.status(500).json({
            error: 'No se han podido obtener los usuarios'
        });

    }

});

router.get('/:id', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ error: 'ID de usuario no válido' });
        }

        const [usuarios] = await pool.query(
            'SELECT id, nombre, apellidos, email, rol, activo FROM usuarios WHERE id = ?',
            [id]
        );

        if (usuarios.length === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        res.json(usuarios[0]);

    } catch (error) {
        console.error('Error al obtener usuario:', error);
        res.status(500).json({ error: 'Error al obtener el usuario' });
    }
});

router.put('/:id',verificarToken,verificarAdmin, async (req, res) => {

    try {

        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                error: 'ID de usuario no válido'
            });
        }

        const {
            nombre,
            apellidos,
            email,
            rol
        } = req.body;

        if (
            Number(req.params.id) === Number(req.usuario.id) &&
            rol !== req.usuario.rol
        ) {
            return res.status(403).json({
                error: 'No puedes cambiar tu propio rol'
            });
        }

        if (
            typeof nombre !== 'string' ||
            typeof apellidos !== 'string' ||
            typeof email !== 'string' ||
            typeof rol !== 'string' ||
            !nombre.trim() ||
            !apellidos.trim() ||
            !email.trim() ||
            !rol.trim()
        ) {
            return res.status(400).json({
                error: 'Todos los campos son obligatorios y deben ser válidos'
            });
        }

        if (nombre.trim().length > 100 || apellidos.trim().length > 100) {
            return res.status(400).json({
                error: 'El nombre y los apellidos no pueden superar los 100 caracteres'
            });
        }

        const emailNormalizado = email.trim().toLowerCase();

        const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formatoEmail.test(emailNormalizado)) {
            return res.status(400).json({
                error: 'El formato del email no es válido'
            });
        }

        const rolesPermitidos = [
            'admin',
            'editor',
            'cliente'
        ];

        if (!rolesPermitidos.includes(rol)) {
            return res.status(400).json({
                error: 'El rol indicado no es válido'
            });
        }

        const [usuarios] = await pool.query(
            `
            SELECT id
            FROM usuarios
            WHERE email = ?
            AND id != ?
            `,
            [emailNormalizado, req.params.id]
        );

        if (usuarios.length > 0) {
            return res.status(409).json({
                error: 'Ya existe otro usuario con ese email'
            });
        }

        const [resultado] = await pool.query(
            `
            UPDATE usuarios
            SET
                nombre = ?,
                apellidos = ?,
                email = ?,
                rol = ?
            WHERE id = ?
            `,
            [
                nombre.trim(),
                apellidos.trim(),
                emailNormalizado,
                rol,
                req.params.id
            ]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                error: 'Usuario no encontrado'
            });
        }

        res.json({
            mensaje: 'Usuario actualizado correctamente'
        });

    } catch (error) {

        console.error(
            'Error al actualizar el usuario:',
            error
        );

        res.status(500).json({
            error: 'No se ha podido actualizar el usuario'
        });

    }

});

router.delete('/:id', verificarToken, verificarAdmin, async (req, res) => {

    try {

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                error: 'ID de usuario no válido'
            });
        }

        if (id === Number(req.usuario.id)) {
            return res.status(403).json({
                error: 'No puedes dar de baja tu propio usuario'
            });
        }

        const [resultado] = await pool.query(
            `
            UPDATE usuarios
            SET activo = 0
            WHERE id = ?
            AND activo = 1
            `,
            [id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                error: 'Usuario no encontrado o ya está dado de baja'
            });
        }

        res.json({
            mensaje: 'Usuario dado de baja correctamente'
        });

    } catch (error) {

        console.error(
            'Error al dar de baja el usuario:',
            error
        );

        res.status(500).json({
            error: 'No se ha podido dar de baja el usuario'
        });

    }

});

router.patch('/:id/reactivar', verificarToken, verificarAdmin, async (req, res) => {

    try {

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                error: 'ID de usuario no válido'
            });
        }

        const [resultado] = await pool.query(
            `
            UPDATE usuarios
            SET activo = 1
            WHERE id = ?
            AND activo = 0
            `,
            [id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                error: 'Usuario no encontrado o ya está activo'
            });
        }

        res.json({
            mensaje: 'Usuario reactivado correctamente'
        });

    } catch (error) {

        console.error(
            'Error al reactivar el usuario:',
            error
        );

        res.status(500).json({
            error: 'No se ha podido reactivar el usuario'
        });

    }

});

router.post('/', async (req, res) => {

    try {

        const {
            nombre,
            apellidos,
            email,
            password
        } = req.body;

        if (
            typeof nombre !== 'string' ||
            typeof apellidos !== 'string' ||
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            !nombre.trim() ||
            !apellidos.trim() ||
            !email.trim() ||
            !password ||
            password.length < 8 ||
            Buffer.byteLength(password, 'utf8') > 72
        ) {
            return res.status(400).json({
                error: 'Todos los campos son obligatorios y deben ser válidos'
            });
        }

        const emailNormalizado = email.trim().toLowerCase();

        const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formatoEmail.test(emailNormalizado)) {
            return res.status(400).json({
                error: 'El formato del email no es válido'
            });
        }

        if (
            nombre.trim().length > 100 ||
            apellidos.trim().length > 100
        ) {
            return res.status(400).json({
                error: 'El nombre y los apellidos no pueden superar los 100 caracteres'
            });
        }

        const [usuarios] = await pool.query(
            'SELECT id FROM usuarios WHERE email = ?',
            [emailNormalizado]
        );

        if (usuarios.length > 0) {
            return res.status(409).json({
                error: 'Ya existe un usuario con ese email'
            });
        }

        const passwordHash =
            await bcrypt.hash(password, 10);

        const [resultado] = await pool.query(`
            INSERT INTO usuarios
                (nombre, apellidos, email, password)
            VALUES
                (?, ?, ?, ?)
        `, [
            nombre.trim(),
            apellidos.trim(),
            emailNormalizado,
            passwordHash
        ]);

        res.status(201).json({
            mensaje: 'Usuario registrado correctamente',
            usuarioId: resultado.insertId
        });

    } catch (error) {

        console.error('Error al registrar usuario:', error);

        // El correo ya existe (índice UNIQUE)
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                error: 'Ya existe una cuenta registrada con ese correo electrónico'
            });
        }

        res.status(500).json({
            error: 'No se ha podido registrar el usuario'
        });

    }

});

router.post('/login', loginLimiter, async (req, res) => {

    try {

        const {
            email,
            password
        } = req.body;

        // Comprobar que los datos sean válidos
        if (
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            !email.trim() ||
            !password ||
            password.length < 8 ||
            Buffer.byteLength(password, 'utf8') > 72
        ) {
            return res.status(400).json({
                error: 'Email y contraseña son obligatorios y deben ser válidos'
            });
        }

        // Normalizar y validar el email
        const emailNormalizado = email.trim().toLowerCase();

        const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formatoEmail.test(emailNormalizado)) {
            return res.status(400).json({
                error: 'El formato del email no es válido'
            });
        }

        // Buscar únicamente usuarios activos
        const [usuarios] = await pool.query(`
            SELECT
                id,
                nombre,
                apellidos,
                email,
                password,
                rol
            FROM usuarios
            WHERE email = ?
            AND activo = 1
        `, [emailNormalizado]);

        if (usuarios.length === 0) {
            return res.status(401).json({
                error: 'Email o contraseña incorrectos'
            });
        }

        const usuario = usuarios[0];

        // Comparar la contraseña con el hash almacenado
        const passwordCorrecta = await bcrypt.compare(
            password,
            usuario.password
        );

        if (!passwordCorrecta) {
            return res.status(401).json({
                error: 'Email o contraseña incorrectos'
            });
        }

        // Comprobar que existe el secreto JWT
        if (!process.env.JWT_SECRET) {
            console.error('JWT_SECRET no está configurado');

            return res.status(500).json({
                error: 'Error interno del servidor'
            });
        }

        // Generar el token JWT
        const token = jwt.sign(
            {
                id: usuario.id,
                rol: usuario.rol
            },
            process.env.JWT_SECRET,
            {
                expiresIn: '2h'
            }
        );

        // Devolver los datos del usuario
        res.json({
            mensaje: 'Inicio de sesión correcto',
            token: token,
            usuario: {
                id: usuario.id,
                nombre: usuario.nombre,
                apellidos: usuario.apellidos,
                email: usuario.email,
                rol: usuario.rol
            }
        });

    } catch (error) {

        console.error('Error al iniciar sesión:', error);

        res.status(500).json({
            error: 'No se ha podido iniciar sesión'
        });

    }

});

router.patch('/perfil', verificarToken, async (req, res) => {

    try {
        const { nombre, apellidos, email } = req.body;

        if (
            typeof nombre !== 'string' ||
            typeof apellidos !== 'string' ||
            typeof email !== 'string' ||
            !nombre.trim() ||
            !apellidos.trim() ||
            !email.trim()
        ) {
            return res.status(400).json({
                error: 'Nombre, apellidos y email son obligatorios y deben ser válidos'
            });
        }

        if (nombre.trim().length > 100 || apellidos.trim().length > 100) {
            return res.status(400).json({
                error: 'El nombre y los apellidos no pueden superar los 100 caracteres'
            });
        }

        const emailNormalizado = email.trim().toLowerCase();

        const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formatoEmail.test(emailNormalizado)) {
            return res.status(400).json({
                error: 'El formato del email no es válido'
            });
        }

        // Comprobar que el email no pertenece a otro usuario
        const [usuarios] = await pool.query(
            'SELECT id FROM usuarios WHERE email = ? AND id != ?',
            [emailNormalizado, req.usuario.id]
        );

        if (usuarios.length > 0) {
            return res.status(409).json({
                error: 'Ese email ya está registrado'
            });
        }

        // Actualizar únicamente los datos permitidos del perfil
        const [resultado] = await pool.query(
            `UPDATE usuarios
            SET nombre = ?, apellidos = ?, email = ?
            WHERE id = ? AND activo = 1`,
            [nombre.trim(), apellidos.trim(), emailNormalizado, req.usuario.id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(401).json({
                error: 'Usuario no encontrado o desactivado'
            });
        }

        res.json({
            mensaje: 'Perfil actualizado correctamente'
        });

    } catch (error) {

        console.error('Error al actualizar el perfil:', error);

        // Email duplicado detectado por el índice UNIQUE
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                error: 'Ese email ya está registrado'
            });
        }

        res.status(500).json({
            error: 'No se ha podido actualizar el perfil'
        });
    }

});

module.exports = router;