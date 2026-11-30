require('dotenv').config();

const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const pool = require('./db');
const librosRouter = require('./routes/libros');
const autoresRouter = require('./routes/autores');
const categoriasRouter = require('./routes/categorias');
const resenasRouter = require('./routes/resenas');
const usuariosRouter = require('./routes/usuarios');
const pedidosRouter = require('./routes/pedidos');
const lineasPedidoRouter = require('./routes/lineas-pedido');
const contactoRouter = require('./routes/contacto');

const app = express();

app.use(helmet({
    crossOriginResourcePolicy: {
        policy: 'cross-origin'
    }
}));

app.use(cors({
    origin: 'http://127.0.0.1:5500',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '100kb' }));

// Servir únicamente imágenes JPG y PNG de las portadas
app.use('/uploads/portadas', (req, res, next) => {

    const extension = path.extname(req.path).toLowerCase();

    if (!['.jpg', '.jpeg', '.png'].includes(extension)) {
        return res.status(403).json({
            error: 'Acceso al archivo no permitido'
        });
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');

    next();

}, express.static(path.join(__dirname, 'uploads', 'portadas'), {
    dotfiles: 'deny',
    index: false,
    fallthrough: false,
    setHeaders: (res, filePath) => {
        const extension = path.extname(filePath).toLowerCase();

        res.setHeader(
            'Content-Type',
            extension === '.png' ? 'image/png' : 'image/jpeg'
        );

        res.setHeader('X-Content-Type-Options', 'nosniff');
    }
}));

const PORT = 3000;

app.use('/api/libros', librosRouter);
app.use('/api/autores', autoresRouter);
app.use('/api/categorias', categoriasRouter);
app.use('/api/resenas', resenasRouter);
app.use('/api/usuarios', usuariosRouter);
app.use('/api/pedidos', pedidosRouter);
app.use('/api/lineas-pedido', lineasPedidoRouter);
app.use('/api/contacto', contactoRouter);

app.get('/', (req, res) => {
    res.send('Punto Didot Backend funcionando correctamente');
});

// Manejo general de errores
app.use((err, req, res, next) => {

    console.error('Error del servidor:', err);

    if (err.type === 'entity.too.large') {
        return res.status(413).json({
            error: 'La petición supera el tamaño permitido'
        });
    }

    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return res.status(400).json({
            error: 'El JSON enviado no es válido'
        });
    }

    res.status(500).json({
        error: 'Ha ocurrido un error interno del servidor'
    });

});

app.listen(PORT, () => {
    console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
});