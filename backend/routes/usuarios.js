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

/* ==========================================================================
   LIMITADOR DE REGISTRO
   ========================================================================== */

const registerLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 5,

    standardHeaders: true,

    legacyHeaders: false,

    message: {
        error: 'Demasiados intentos de registro. Inténtalo de nuevo dentro de 15 minutos.'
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

router.post('/admin', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const { nombre, apellidos, email, password, rol } = req.body ?? {};
        const rolesPermitidos = ['cliente', 'editor', 'admin'];

        if ([nombre, apellidos, email, password, rol].some(valor => typeof valor !== 'string')) {
            return res.status(400).json({ error: 'Todos los campos son obligatorios y deben ser válidos' });
        }

        const nombreNormalizado = nombre.trim();
        const apellidosNormalizados = apellidos.trim();
        const emailNormalizado = email.trim().toLowerCase();

        if (!nombreNormalizado || !apellidosNormalizados || !emailNormalizado || !password || !rolesPermitidos.includes(rol)) {
            return res.status(400).json({ error: 'Todos los campos son obligatorios y deben ser válidos' });
        }

        if (nombreNormalizado.length > 100 || apellidosNormalizados.length > 150 || emailNormalizado.length > 150) {
            return res.status(400).json({ error: 'Los datos superan la longitud permitida' });
        }

        if (!/^\S+@\S+\.\S+$/.test(emailNormalizado)) {
            return res.status(400).json({ error: 'El formato del email no es válido' });
        }

        if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
            return res.status(400).json({ error: 'La contraseña debe tener entre 8 y 72 bytes' });
        }

        const [existentes] = await pool.query(
            'SELECT id FROM usuarios WHERE email = ? LIMIT 1',
            [emailNormalizado]
        );

        if (existentes.length > 0) {
            return res.status(409).json({ error: 'Ese email ya está registrado' });
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const [resultado] = await pool.query(
            `INSERT INTO usuarios (nombre, apellidos, email, password, rol, activo)
             VALUES (?, ?, ?, ?, ?, 1)`,
            [nombreNormalizado, apellidosNormalizados, emailNormalizado, passwordHash, rol]
        );

        res.status(201).json({ mensaje: 'Usuario creado correctamente', usuarioId: resultado.insertId });
    } catch (error) {
        console.error('Error al crear usuario desde administración:', error);
        res.status(500).json({ error: 'No se ha podido crear el usuario' });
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

        const [usuariosObjetivo] = await pool.query(
            `
            SELECT rol, activo
            FROM usuarios
            WHERE id = ?
            LIMIT 1
            `,
            [id]
        );

        if (usuariosObjetivo.length === 0) {
            return res.status(404).json({
                error: 'Usuario no encontrado'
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

        if (
            Number(usuariosObjetivo[0].activo) === 1 &&
            usuariosObjetivo[0].rol === 'admin' &&
            rol !== 'admin'
        ) {
            const [administradores] = await pool.query(
                `
                SELECT COUNT(*) AS total
                FROM usuarios
                WHERE rol = 'admin'
                  AND activo = 1
                `
            );

            if (Number(administradores[0].total) <= 1) {
                return res.status(409).json({
                    error: 'No se puede retirar el rol del último administrador activo'
                });
            }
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

        const [usuariosObjetivo] = await pool.query(
            `
            SELECT rol, activo
            FROM usuarios
            WHERE id = ?
            LIMIT 1
            `,
            [id]
        );

        if (usuariosObjetivo.length === 0) {
            return res.status(404).json({
                error: 'Usuario no encontrado'
            });
        }

        if (
            Number(usuariosObjetivo[0].activo) === 1 &&
            usuariosObjetivo[0].rol === 'admin'
        ) {
            const [administradores] = await pool.query(
                `
                SELECT COUNT(*) AS total
                FROM usuarios
                WHERE rol = 'admin'
                  AND activo = 1
                `
            );

            if (Number(administradores[0].total) <= 1) {
                return res.status(409).json({
                    error: 'No se puede dar de baja al último administrador activo'
                });
            }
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


/* ==========================================================================
   REGISTRO DE USUARIOS
   Creación de cuentas de cliente
   ========================================================================== */

router.post('/', registerLimiter, async (req, res) => {

    try {

        /* 01 · VALIDAR LOS DATOS RECIBIDOS */

        const {
            nombre,
            apellidos,
            email,
            password
        } = req.body ?? {};

        if (
            typeof nombre !== 'string' ||
            typeof apellidos !== 'string' ||
            typeof email !== 'string' ||
            typeof password !== 'string'
        ) {

            return res.status(400).json({
                error: 'Todos los campos son obligatorios y deben ser válidos'
            });

        }

        /* 02 · NORMALIZAR LOS DATOS */

        const nombreNormalizado = nombre.trim();
        const apellidosNormalizados = apellidos.trim();
        const emailNormalizado = email.trim().toLowerCase();

        if (
            !nombreNormalizado ||
            !apellidosNormalizados ||
            !emailNormalizado ||
            !password
        ) {

            return res.status(400).json({
                error: 'Todos los campos son obligatorios'
            });

        }

        /* 03 · VALIDAR LONGITUDES */

        if (nombreNormalizado.length > 100) {

            return res.status(400).json({
                error: 'El nombre no puede superar los 100 caracteres'
            });

        }

        if (apellidosNormalizados.length > 150) {

            return res.status(400).json({
                error: 'Los apellidos no pueden superar los 150 caracteres'
            });

        }

        if (emailNormalizado.length > 150) {

            return res.status(400).json({
                error: 'El correo electrónico no puede superar los 150 caracteres'
            });

        }

        /* 04 · VALIDAR EL EMAIL */

        const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formatoEmail.test(emailNormalizado)) {

            return res.status(400).json({
                error: 'El formato del email no es válido'
            });

        }

        /* 05 · VALIDAR LA CONTRASEÑA */

        if (password.length < 8) {

            return res.status(400).json({
                error: 'La contraseña debe tener al menos 8 caracteres'
            });

        }

        if (Buffer.byteLength(password, 'utf8') > 72) {

            return res.status(400).json({
                error: 'La contraseña no puede superar los 72 bytes'
            });

        }

        /* 06 · COMPROBAR SI EL EMAIL YA EXISTE */

        const [usuarios] = await pool.query(
            `
            SELECT id
            FROM usuarios
            WHERE email = ?
            LIMIT 1
            `,
            [emailNormalizado]
        );

        if (usuarios.length > 0) {

            return res.status(409).json({
                error: 'Ya existe una cuenta registrada con ese correo electrónico'
            });

        }

        /* 07 · GENERAR EL HASH DE LA CONTRASEÑA */

        const passwordHash = await bcrypt.hash(password, 10);

        /* 08 · CREAR LA CUENTA */

        const [resultado] = await pool.query(
            `
            INSERT INTO usuarios (
                nombre,
                apellidos,
                email,
                password,
                rol,
                activo
            )
            VALUES (?, ?, ?, ?, 'cliente', 1)
            `,
            [
                nombreNormalizado,
                apellidosNormalizados,
                emailNormalizado,
                passwordHash
            ]
        );

        /* 09 · CONFIRMAR EL REGISTRO */

        res.set('Cache-Control', 'no-store');

        return res.status(201).json({
            mensaje: 'Usuario registrado correctamente',
            usuarioId: resultado.insertId
        });

    } catch (error) {

        /* 10 · GESTIONAR ERRORES */

        if (error.code === 'ER_DUP_ENTRY') {

            return res.status(409).json({
                error: 'Ya existe una cuenta registrada con ese correo electrónico'
            });

        }

        console.error(
            'Error al registrar usuario:',
            error.code || error.name
        );

        return res.status(500).json({
            error: 'No se ha podido registrar el usuario'
        });

    }

});


/* ==========================================================================
   INICIO DE SESIÓN
   Autenticación mediante bcrypt y JWT
   ========================================================================== */

router.post('/login', loginLimiter, async (req, res) => {

    try {

        /* 01 · VALIDAR CREDENCIALES */

        const { email, password } = req.body ?? {};

        if (
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                error: 'Email y contraseña son obligatorios'
            });
        }

        /* 02 · NORMALIZAR EL EMAIL */

        const emailNormalizado = email.trim().toLowerCase();

        if (emailNormalizado.length > 150) {
            return res.status(400).json({
                error: 'El email no puede superar los 150 caracteres'
            });
        }

        const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formatoEmail.test(emailNormalizado)) {
            return res.status(400).json({
                error: 'El formato del email no es válido'
            });
        }

        /* 03 · VALIDAR LONGITUD DE LA CONTRASEÑA */

        if (
            password.length < 8 ||
            Buffer.byteLength(password, 'utf8') > 72
        ) {
            return res.status(401).json({
                error: 'Email o contraseña incorrectos'
            });
        }

        /* 04 · COMPROBAR CONFIGURACIÓN JWT */

        if (!process.env.JWT_SECRET) {

            console.error('JWT_SECRET no está configurado');

            return res.status(500).json({
                error: 'Error interno del servidor'
            });
        }

        /* 05 · BUSCAR USUARIO ACTIVO */

        const [usuarios] = await pool.query(
            `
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
            LIMIT 1
            `,
            [emailNormalizado]
        );

        const usuario = usuarios[0];

        /* 06 · VERIFICAR CONTRASEÑA */

        if (!usuario) {

            return res.status(401).json({
                error: 'Email o contraseña incorrectos'
            });
        }

        const passwordCorrecta = await bcrypt.compare(
            password,
            usuario.password
        );

        if (!passwordCorrecta) {

            return res.status(401).json({
                error: 'Email o contraseña incorrectos'
            });
        }

        /* 07 · GENERAR TOKEN JWT */

        const token = jwt.sign(
            {
                id: usuario.id,
                rol: usuario.rol
            },
            process.env.JWT_SECRET,
            {
                algorithm: 'HS256',
                expiresIn: '2h'
            }
        );

        /* 08 · EVITAR ALMACENAMIENTO EN CACHÉ */

        res.set('Cache-Control', 'no-store');

        /* 09 · DEVOLVER SESIÓN */

        return res.status(200).json({
            mensaje: 'Inicio de sesión correcto',
            token,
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

        return res.status(500).json({
            error: 'No se ha podido iniciar sesión'
        });

    }

});


/* ==========================================================================
   ACTUALIZAR PERFIL DEL USUARIO AUTENTICADO
   ========================================================================== */

router.patch('/perfil', verificarToken, async (req, res) => {

    try {

        const { nombre, apellidos, email } = req.body ?? {};

        /* 01 · VALIDAR TIPOS DE DATOS */

        if (
            typeof nombre !== 'string' ||
            typeof apellidos !== 'string' ||
            typeof email !== 'string'
        ) {
            return res.status(400).json({
                error: 'Nombre, apellidos y email son obligatorios y deben ser válidos'
            });
        }

        /* 02 · NORMALIZAR DATOS */

        const nombreNormalizado = nombre.trim();
        const apellidosNormalizados = apellidos.trim();
        const emailNormalizado = email.trim().toLowerCase();

        /* 03 · VALIDAR CAMPOS OBLIGATORIOS */

        if (
            !nombreNormalizado ||
            !apellidosNormalizados ||
            !emailNormalizado
        ) {
            return res.status(400).json({
                error: 'Todos los campos son obligatorios'
            });
        }

        /* 04 · VALIDAR LONGITUDES */

        if (nombreNormalizado.length > 100) {
            return res.status(400).json({
                error: 'El nombre no puede superar los 100 caracteres'
            });
        }

        if (apellidosNormalizados.length > 150) {
            return res.status(400).json({
                error: 'Los apellidos no pueden superar los 150 caracteres'
            });
        }

        if (emailNormalizado.length > 150) {
            return res.status(400).json({
                error: 'El email no puede superar los 150 caracteres'
            });
        }

        /* 05 · VALIDAR FORMATO DEL EMAIL */

        const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formatoEmail.test(emailNormalizado)) {
            return res.status(400).json({
                error: 'El formato del email no es válido'
            });
        }

        /* 06 · COMPROBAR EMAIL DUPLICADO */

        const [usuarios] = await pool.query(
            `
            SELECT id
            FROM usuarios
            WHERE email = ?
            AND id != ?
            LIMIT 1
            `,
            [
                emailNormalizado,
                req.usuario.id
            ]
        );

        if (usuarios.length > 0) {
            return res.status(409).json({
                error: 'Ese email ya está registrado'
            });
        }

        /* 07 · ACTUALIZAR PERFIL */

        const [resultado] = await pool.query(
            `
            UPDATE usuarios
            SET
                nombre = ?,
                apellidos = ?,
                email = ?
            WHERE id = ?
            AND activo = 1
            `,
            [
                nombreNormalizado,
                apellidosNormalizados,
                emailNormalizado,
                req.usuario.id
            ]
        );

        if (resultado.affectedRows === 0) {

            const [usuariosActivos] = await pool.query(
                `
                SELECT id
                FROM usuarios
                WHERE id = ?
                AND activo = 1
                LIMIT 1
                `,
                [req.usuario.id]
            );

            if (usuariosActivos.length === 0) {
                return res.status(401).json({
                    error: 'Usuario no encontrado o desactivado'
                });
            }
        }

        /* 08 · RESPUESTA CORRECTA */

        res.json({
            mensaje: 'Perfil actualizado correctamente'
        });

    } catch (error) {

        /* 09 · GESTIÓN DE ERRORES */

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                error: 'Ese email ya está registrado'
            });
        }

        console.error(
            'Error al actualizar el perfil:',
            error
        );

        res.status(500).json({
            error: 'No se ha podido actualizar el perfil'
        });

    }

});

module.exports = router;
