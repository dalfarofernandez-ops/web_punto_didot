
/* ==========================================================================
   PUNTO DIDOT - ADMINISTRACIÓN DE LIBROS
   ========================================================================== */

const API_BASE = 'http://localhost:3000/api';
const SERVER_BASE = 'http://localhost:3000';

const TOKEN_KEY = 'puntoDidotToken';
const USER_KEY = 'puntoDidotUser';

const MAX_COVER_SIZE = 5 * 1024 * 1024;
const MAX_PRICE = 99999999.99;
const MAX_STOCK = 2147483647;
const MAX_PAGES = 100000;

const COVER_TYPES = [
    'image/jpeg',
    'image/png'
];

const $ = id => document.getElementById(id);

const controladorPeticiones = new AbortController();

let token = '';
let saliendo = false;
let procesando = false;
let sesionVerificada = false;
let catalogosDisponibles = false;
let listadoDisponible = false;
let cargandoListado = false;
let instantaneaLibroEditado = null;

const FILTROS_INICIALES = Object.freeze({
    buscar: '',
    estado: 'todos',
    categoria: '',
    orden: 'recientes',
    page: 1,
    limit: 10
});

let filtrosAplicados = { ...FILTROS_INICIALES };
let paginacionActual = null;


/* ==========================================================================
   INICIALIZACIÓN
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {

    const elementosNecesarios = [
        'adminBooks',
        'adminBooksMessage',
        'adminLogout',
        'newBookButton',
        'newBookFormContainer',
        'newBookForm',
        'newBookMessage',
        'createBookButton',
        'cancelNewBook',
        'adminEditForm',
        'editBookForm',
        'editBookMessage',
        'updateBookButton',
        'cancelEdit',
        'editCoverPreview',
        'booksFiltersForm',
        'booksFiltersFields',
        'booksSearch',
        'booksStatus',
        'booksCategory',
        'booksOrder',
        'booksLimit',
        'clearBooksFilters',
        'searchBooksButton',
        'booksResultsInfo',
        'booksResultsCount',
        'booksPageInfo',
        'booksPagination',
        'previousBooksPage',
        'nextBooksPage',
        'booksCurrentPage'
    ];

    if (!elementosNecesarios.every(id => $(id))) {

        console.error(
            'No se han encontrado los elementos necesarios de administración.'
        );

        return;
    }

    $('newBookButton').disabled = true;
    $('booksFiltersFields').disabled = true;

    $('newBookButton').setAttribute(
        'aria-expanded',
        'false'
    );

    $('adminLogout').addEventListener(
        'click',
        cerrarSesion
    );

    $('newBookButton').addEventListener(
        'click',
        abrirFormularioNuevo
    );

    $('cancelNewBook').addEventListener(
        'click',
        () => cerrarFormularioNuevo(true)
    );

    $('cancelEdit').addEventListener(
        'click',
        () => cerrarFormularioEdicion(true)
    );

    $('newBookForm').addEventListener(
        'submit',
        crearLibro
    );

    $('editBookForm').addEventListener(
        'submit',
        actualizarLibro
    );

    $('booksFiltersForm').addEventListener(
        'submit',
        aplicarFiltros
    );

    $('clearBooksFilters').addEventListener(
        'click',
        limpiarFiltros
    );

    $('previousBooksPage').addEventListener(
        'click',
        () => cambiarPagina(-1)
    );

    $('nextBooksPage').addEventListener(
        'click',
        () => cambiarPagina(1)
    );

    try {

        mostrarMensaje(
            'adminBooksMessage',
            'Verificando sesión...'
        );

        sesionVerificada = await verificarSesion();

        if (!sesionVerificada || saliendo) return;

        ocultarMensaje('adminBooksMessage');

        const resultados = await Promise.all([
            cargarLibros(),
            cargarAutoresYCategorias()
        ]);

        if (saliendo) return;

        if (!resultados[1]) {

            mostrarMensaje(
                'adminBooksMessage',
                'No se han podido cargar los autores o las categorías. Recarga la página para volver a intentarlo.',
                'error'
            );

        }

        actualizarDisponibilidad();

    } catch (error) {

        gestionarError(
            error,
            'adminBooksMessage',
            'No se ha podido verificar la sesión.'
        );

    }

});


/* ==========================================================================
   AUTENTICACIÓN Y AUTORIZACIÓN
   ========================================================================== */

function obtenerUsuario() {

    try {

        const usuario = JSON.parse(
            localStorage.getItem(USER_KEY)
        );

        if (
            !usuario ||
            typeof usuario !== 'object' ||
            !Number.isSafeInteger(usuario.id) ||
            usuario.id <= 0 ||
            typeof usuario.rol !== 'string'
        ) {
            return null;
        }

        return usuario;

    } catch {

        return null;

    }

}


function limpiarSesion() {

    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);

}


function redirigirLogin() {

    if (saliendo) return;

    saliendo = true;

    controladorPeticiones.abort();

    limpiarSesion();

    window.location.replace('../login.html');

}


function denegarAcceso() {

    if (saliendo) return;

    saliendo = true;

    controladorPeticiones.abort();

    window.location.replace('../index.html');

}


function cerrarSesion() {

    if (saliendo) return;

    saliendo = true;

    $('adminLogout').disabled = true;
    $('booksFiltersFields').disabled = true;

    controladorPeticiones.abort();

    limpiarSesion();

    $('adminBooks').replaceChildren();

    $('newBookForm').reset();
    $('editBookForm').reset();

    $('newBookFormContainer').hidden = true;
    $('adminEditForm').hidden = true;
    $('booksResultsInfo').hidden = true;
    $('booksPagination').hidden = true;

    window.location.replace('../index.html');

}


async function verificarSesion() {

    token = localStorage.getItem(TOKEN_KEY) || '';

    const usuario = obtenerUsuario();

    if (!token.trim() || !usuario) {

        redirigirLogin();

        return false;

    }

    if (usuario.rol !== 'admin') {

        denegarAcceso();

        return false;

    }

    const datos = await solicitarDatos(
        '/usuarios/perfil'
    );

    if (saliendo) return false;

    const perfil = datos?.usuario;

    if (
        !perfil ||
        !Number.isSafeInteger(perfil.id) ||
        perfil.id !== usuario.id ||
        typeof perfil.rol !== 'string'
    ) {

        redirigirLogin();

        return false;

    }

    localStorage.setItem(
        USER_KEY,
        JSON.stringify(perfil)
    );

    if (perfil.rol !== 'admin') {

        denegarAcceso();

        return false;

    }

    return true;

}


/* ==========================================================================
   COMUNICACIÓN CON EL BACKEND
   ========================================================================== */

async function solicitarDatos(
    endpoint,
    opciones = {},
    autenticada = true
) {

    const headers = new Headers(
        opciones.headers || {}
    );

    headers.set('Accept', 'application/json');

    if (autenticada) {

        headers.set(
            'Authorization',
            `Bearer ${token}`
        );

    }

    const respuesta = await fetch(
        `${API_BASE}${endpoint}`,
        {
            ...opciones,
            headers,
            cache: 'no-store',
            signal: controladorPeticiones.signal
        }
    );

    const datos = await respuesta.json()
        .catch(() => null);

    if (!respuesta.ok) {

        const error = new Error(
            typeof datos?.error === 'string'
                ? datos.error
                : 'No se ha podido completar la petición.'
        );

        error.status = respuesta.status;

        throw error;

    }

    if (datos === null) {

        throw new Error(
            'El servidor ha devuelto una respuesta no válida.'
        );

    }

    return datos;

}


/* ==========================================================================
   MENSAJES Y GESTIÓN DE ERRORES
   ========================================================================== */

function mostrarMensaje(
    id,
    mensaje,
    tipo = 'info'
) {

    const elemento = $(id);

    if (!elemento) return;

    elemento.classList.remove(
        'is-info',
        'is-success',
        'is-error'
    );

    elemento.classList.add(`is-${tipo}`);

    elemento.textContent = mensaje;
    elemento.hidden = false;

}


function ocultarMensaje(id) {

    const elemento = $(id);

    if (!elemento) return;

    elemento.textContent = '';

    elemento.classList.remove(
        'is-info',
        'is-success',
        'is-error'
    );

    elemento.hidden = true;

}


function gestionarError(
    error,
    mensajeId,
    mensajeAlternativo
) {

    if (
        saliendo ||
        error.name === 'AbortError'
    ) {
        return;
    }

    if (error.status === 401) {

        redirigirLogin();

        return;

    }

    if (error.status === 403) {

        denegarAcceso();

        return;

    }

    let mensaje = mensajeAlternativo;

    if (error instanceof TypeError) {

        mensaje =
            'No se ha podido conectar con el servidor. ' +
            'Comprueba que el backend está funcionando.';

    } else if (
        error.status >= 400 &&
        error.status < 500
    ) {

        mensaje = error.message || mensajeAlternativo;

    }

    mostrarMensaje(
        mensajeId,
        mensaje,
        'error'
    );

    console.error(
        mensajeAlternativo,
        error.message
    );

}


/* ==========================================================================
   ESTADOS DE LA INTERFAZ
   ========================================================================== */

function actualizarDisponibilidad() {

    const interfazBloqueada =
        saliendo ||
        procesando ||
        cargandoListado ||
        !sesionVerificada;

    $('newBookButton').disabled =
        interfazBloqueada ||
        !catalogosDisponibles ||
        !listadoDisponible;

    $('booksFiltersFields').disabled =
        interfazBloqueada;

    $('previousBooksPage').disabled =
        interfazBloqueada ||
        !listadoDisponible ||
        !paginacionActual?.hayAnterior;

    $('nextBooksPage').disabled =
        interfazBloqueada ||
        !listadoDisponible ||
        !paginacionActual?.haySiguiente;

    $('adminBooks')
        .querySelectorAll('button')
        .forEach(boton => {

            const requiereCatalogos =
                boton.dataset.action === 'edit';

            boton.disabled =
                interfazBloqueada ||
                !listadoDisponible ||
                (
                    requiereCatalogos &&
                    !catalogosDisponibles
                );

        });

}


function cambiarEstadoOperacion(estado) {

    procesando = estado;

    [
        $('newBookForm'),
        $('editBookForm')
    ].forEach(formulario => {

        formulario.setAttribute(
            'aria-busy',
            String(estado)
        );

        formulario
            .querySelectorAll(
                'input, textarea, select, button'
            )
            .forEach(elemento => {

                elemento.disabled = estado;

            });

    });

    actualizarDisponibilidad();

}


function crearElemento(tag, clase, texto) {

    const elemento = document.createElement(tag);

    if (clase) {

        elemento.className = clase;

    }

    if (texto !== undefined) {

        elemento.textContent = texto;

    }

    return elemento;

}


function esIdValido(id) {

    return (
        /^\d+$/.test(String(id)) &&
        Number.isSafeInteger(Number(id)) &&
        Number(id) > 0 &&
        Number(id) <= MAX_STOCK
    );

}


function desplazarHasta(elemento) {

    const movimientoReducido = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
    ).matches;

    elemento.scrollIntoView({

        behavior: movimientoReducido
            ? 'auto'
            : 'smooth',

        block: 'start'

    });

}


/* ==========================================================================
   BUSCADOR Y FILTROS
   ========================================================================== */

function obtenerFiltrosFormulario() {

    return {

        buscar: $('booksSearch').value.trim(),

        estado: $('booksStatus').value,

        categoria: $('booksCategory').value,

        orden: $('booksOrder').value,

        page: 1,

        limit: Number($('booksLimit').value)

    };

}


function validarFiltros(filtros) {

    const estadosPermitidos = [
        'todos',
        'activos',
        'baja'
    ];

    const ordenesPermitidos = [
        'recientes',
        'titulo',
        'titulo-desc',
        'precio',
        'precio-desc',
        'stock',
        'stock-desc'
    ];

    return (

        typeof filtros.buscar === 'string' &&

        filtros.buscar.length <= 200 &&

        estadosPermitidos.includes(
            filtros.estado
        ) &&

        (
            filtros.categoria === '' ||
            esIdValido(filtros.categoria)
        ) &&

        ordenesPermitidos.includes(
            filtros.orden
        ) &&

        [10, 20, 50].includes(
            filtros.limit
        ) &&

        Number.isSafeInteger(filtros.page) &&

        filtros.page >= 1 &&

        filtros.page <= 1000000

    );

}


async function aplicarFiltros(event) {

    event.preventDefault();

    if (
        saliendo ||
        procesando ||
        cargandoListado ||
        !sesionVerificada
    ) {
        return;
    }

    ocultarMensaje('adminBooksMessage');

    if (!$('booksFiltersForm').reportValidity()) {

        return;

    }

    const filtros = obtenerFiltrosFormulario();

    if (!validarFiltros(filtros)) {

        mostrarMensaje(
            'adminBooksMessage',
            'Los filtros seleccionados no son válidos.',
            'error'
        );

        return;

    }

    filtrosAplicados = { ...filtros };

    await cargarLibros();

}


async function limpiarFiltros() {

    if (
        saliendo ||
        procesando ||
        cargandoListado ||
        !sesionVerificada
    ) {
        return;
    }

    $('booksFiltersForm').reset();

    $('booksSearch').value = '';
    $('booksStatus').value = 'todos';
    $('booksCategory').value = '';
    $('booksOrder').value = 'recientes';
    $('booksLimit').value = '10';

    filtrosAplicados = {
        ...FILTROS_INICIALES
    };

    ocultarMensaje('adminBooksMessage');

    await cargarLibros();

}


async function cambiarPagina(direccion) {

    if (
        saliendo ||
        procesando ||
        cargandoListado ||
        !sesionVerificada ||
        !listadoDisponible ||
        !paginacionActual ||
        ![-1, 1].includes(direccion)
    ) {
        return;
    }

    const nuevaPagina =
        paginacionActual.pagina + direccion;

    if (
        nuevaPagina < 1 ||
        nuevaPagina > paginacionActual.totalPaginas
    ) {
        return;
    }

    filtrosAplicados.page = nuevaPagina;

    ocultarMensaje('adminBooksMessage');

    const cargado = await cargarLibros();

    if (cargado && !saliendo) {

        desplazarHasta(
            $('booksResultsInfo')
        );

    }

}


function construirConsultaLibros() {

    const parametros = new URLSearchParams();

    parametros.set(
        'buscar',
        filtrosAplicados.buscar
    );

    parametros.set(
        'estado',
        filtrosAplicados.estado
    );

    parametros.set(
        'categoria',
        filtrosAplicados.categoria
    );

    parametros.set(
        'orden',
        filtrosAplicados.orden
    );

    parametros.set(
        'page',
        String(filtrosAplicados.page)
    );

    parametros.set(
        'limit',
        String(filtrosAplicados.limit)
    );

    return `/libros/admin/paginados?${parametros.toString()}`;

}


/* ==========================================================================
   VALIDACIÓN DE LA RESPUESTA PAGINADA
   ========================================================================== */

function validarRespuestaPaginada(datos) {

    if (
        !datos ||
        !Array.isArray(datos.libros) ||
        !datos.paginacion
    ) {
        return false;
    }

    const libros = datos.libros;
    const paginacion = datos.paginacion;

    const librosValidos = libros.every(libro =>

        libro &&
        esIdValido(libro.id) &&
        typeof libro.titulo === 'string' &&
        [0, 1].includes(Number(libro.activo))

    );

    if (!librosValidos) return false;

    const camposNumericos = [
        'pagina',
        'limite',
        'total',
        'totalPaginas',
        'desde',
        'hasta'
    ];

    if (
        !camposNumericos.every(campo =>
            Number.isSafeInteger(paginacion[campo]) &&
            paginacion[campo] >= 0
        )
    ) {
        return false;
    }

    if (
        paginacion.pagina < 1 ||
        paginacion.totalPaginas < 1 ||
        paginacion.pagina > paginacion.totalPaginas ||
        ![10, 20, 50].includes(paginacion.limite) ||
        paginacion.limite !== filtrosAplicados.limit ||
        libros.length > paginacion.limite ||
        libros.length > paginacion.total ||
        typeof paginacion.hayAnterior !== 'boolean' ||
        typeof paginacion.haySiguiente !== 'boolean'
    ) {
        return false;
    }

    if (
        paginacion.totalPaginas !==
        Math.max(
            1,
            Math.ceil(
                paginacion.total / paginacion.limite
            )
        )
    ) {
        return false;
    }

    if (
        paginacion.hayAnterior !==
        (paginacion.pagina > 1)
    ) {
        return false;
    }

    if (
        paginacion.haySiguiente !==
        (paginacion.pagina < paginacion.totalPaginas)
    ) {
        return false;
    }

    if (paginacion.total === 0) {

        return (
            libros.length === 0 &&
            paginacion.desde === 0 &&
            paginacion.hasta === 0
        );

    }

    const offset =
        (paginacion.pagina - 1) *
        paginacion.limite;

    return (

        libros.length > 0 &&

        paginacion.desde === offset + 1 &&

        paginacion.hasta === offset + libros.length &&

        paginacion.hasta <= paginacion.total

    );

}


/* ==========================================================================
   CONTADOR DE RESULTADOS Y PAGINACIÓN
   ========================================================================== */

function actualizarPaginacion(paginacion) {

    paginacionActual = { ...paginacion };

    filtrosAplicados.page = paginacion.pagina;

    if (paginacion.total === 0) {

        $('booksResultsCount').textContent =
            'No se han encontrado libros.';

    } else {

        const etiqueta =
            paginacion.total === 1
                ? 'libro'
                : 'libros';

        $('booksResultsCount').textContent =
            `Mostrando ${paginacion.desde}–${paginacion.hasta} ` +
            `de ${paginacion.total} ${etiqueta}`;

    }

    $('booksPageInfo').textContent =
        `Página ${paginacion.pagina} de ${paginacion.totalPaginas}`;

    $('booksCurrentPage').textContent =
        String(paginacion.pagina);

    $('booksResultsInfo').hidden = false;

    $('booksPagination').hidden =
        paginacion.total === 0;

    actualizarDisponibilidad();

}


function ocultarPaginacion() {

    paginacionActual = null;

    $('booksResultsInfo').hidden = true;
    $('booksPagination').hidden = true;

    $('previousBooksPage').disabled = true;
    $('nextBooksPage').disabled = true;

}


/* ==========================================================================
   PORTADAS
   ========================================================================== */

function obtenerUrlPortada(portada) {

    if (typeof portada !== 'string') {

        return '';

    }

    const rutaValida =
        /^\/uploads\/portadas\/[a-zA-Z0-9._-]+\.(?:jpe?g|png)$/i;

    if (!rutaValida.test(portada)) {

        return '';

    }

    return `${SERVER_BASE}${portada}`;

}


function crearPortada(libro) {

    const contenedor = crearElemento(
        'div',
        'admin-book-cover'
    );

    function mostrarAlternativa() {

        contenedor.classList.add(
            'is-unavailable'
        );

        contenedor.replaceChildren(

            crearElemento(
                'span',
                'admin-cover-placeholder',
                'Portada no disponible'
            )

        );

    }

    const url = obtenerUrlPortada(
        libro.portada
    );

    if (!url) {

        mostrarAlternativa();

        return contenedor;

    }

    const imagen = document.createElement('img');

    imagen.alt =
        `Portada de ${libro.titulo || 'libro'}`;

    imagen.loading = 'lazy';
    imagen.decoding = 'async';

    imagen.addEventListener(
        'error',
        mostrarAlternativa,
        { once: true }
    );

    imagen.src = url;

    contenedor.appendChild(imagen);

    return contenedor;

}


function actualizarVistaPortada(portada) {

    const imagen = $('editCoverPreview');

    const url = obtenerUrlPortada(portada);

    imagen.onerror = () => {

        imagen.style.display = 'none';
        imagen.removeAttribute('src');

    };

    if (url) {

        imagen.src = url;
        imagen.style.display = 'block';

    } else {

        imagen.removeAttribute('src');
        imagen.style.display = 'none';

    }

}


/* ==========================================================================
   LISTADO PAGINADO DE LIBROS
   ========================================================================== */

async function cargarLibros() {

    if (cargandoListado || saliendo) {

        return false;

    }

    const contenedor = $('adminBooks');

    cargandoListado = true;
    listadoDisponible = false;

    ocultarPaginacion();

    actualizarDisponibilidad();

    $('booksFiltersForm').setAttribute(
        'aria-busy',
        'true'
    );

    contenedor.setAttribute(
        'aria-busy',
        'true'
    );

    contenedor.replaceChildren(

        crearElemento(
            'p',
            'admin-loading',
            'Cargando libros del catálogo...'
        )

    );

    try {

        const datos = await solicitarDatos(
            construirConsultaLibros()
        );

        if (saliendo) return false;

        if (!validarRespuestaPaginada(datos)) {

            throw new Error(
                'La respuesta del listado paginado no es válida.'
            );

        }

        const libros = datos.libros;

        const fragmento =
            document.createDocumentFragment();

        if (libros.length === 0) {

            fragmento.appendChild(

                crearElemento(
                    'p',
                    'admin-empty',
                    'No se han encontrado libros que coincidan con los criterios seleccionados.'
                )

            );

        } else {

            libros.forEach(libro => {

                fragmento.appendChild(
                    crearTarjetaLibro(libro)
                );

            });

        }

        contenedor.replaceChildren(fragmento);

        listadoDisponible = true;

        actualizarPaginacion(
            datos.paginacion
        );

        return true;

    } catch (error) {

        if (saliendo) return false;

        contenedor.replaceChildren();

        ocultarPaginacion();

        gestionarError(
            error,
            'adminBooksMessage',
            'No se han podido cargar los libros.'
        );

        return false;

    } finally {

        cargandoListado = false;

        $('booksFiltersForm').setAttribute(
            'aria-busy',
            'false'
        );

        contenedor.setAttribute(
            'aria-busy',
            'false'
        );

        actualizarDisponibilidad();

    }

}


/* ==========================================================================
   TARJETAS DE LIBROS
   ========================================================================== */

function crearTarjetaLibro(libro) {

    const activo = Number(libro.activo) === 1;

    const tarjeta = crearElemento(
        'article',
        'admin-book-card'
    );

    const portada = crearPortada(libro);

    const info = crearElemento(
        'div',
        'admin-book-info'
    );

    const categoria = crearElemento(
        'p',
        'admin-book-category',
        libro.categoria || 'Sin categoría'
    );

    const estado = crearElemento(
        'p',
        `admin-book-status ${activo ? 'active' : 'inactive'}`,
        activo ? 'Activo' : 'Dado de baja'
    );

    const titulo = crearElemento(
        'h2',
        '',
        libro.titulo
    );

    const autor = crearElemento(
        'p',
        'admin-book-author',
        libro.autor || 'Sin autor'
    );

    const descripcion = crearElemento(
        'p',
        'admin-book-description',
        libro.descripcion || 'Sin descripción'
    );

    const datos = crearElemento(
        'div',
        'admin-book-data'
    );

    const precio = Number(libro.precio);

    datos.append(

        crearElemento(
            'span',
            '',
            `ISBN: ${libro.isbn || 'No disponible'}`
        ),

        crearElemento(
            'span',
            '',
            `ISBN e-book: ${libro.isbn_ebook || 'No disponible'}`
        ),

        crearElemento(
            'span',
            '',
            `Páginas: ${libro.paginas ?? 'No disponibles'}`
        ),

        crearElemento(
            'span',
            '',
            Number.isFinite(precio)
                ? `${precio.toFixed(2)} €`
                : 'Precio no disponible'
        ),

        crearElemento(
            'span',
            '',
            `Stock: ${libro.stock ?? 'No disponible'}`
        )

    );

    const acciones = crearElemento(
        'div',
        'admin-book-actions'
    );

    const editar = crearElemento(
        'button',
        'admin-edit-button',
        'Editar'
    );

    editar.type = 'button';

    editar.dataset.id = libro.id;
    editar.dataset.action = 'edit';

    editar.setAttribute(
        'aria-label',
        `Editar ${libro.titulo}`
    );

    editar.addEventListener('click', () => {

        cargarLibroParaEditar(libro.id);

    });

    const cambiarEstado = crearElemento(
        'button',
        activo
            ? 'admin-delete-button'
            : 'admin-delete-button admin-reactivate-button',
        activo ? 'Dar de baja' : 'Reactivar'
    );

    cambiarEstado.type = 'button';

    cambiarEstado.dataset.id = libro.id;
    cambiarEstado.dataset.action = 'state';

    cambiarEstado.setAttribute(
        'aria-label',
        `${activo ? 'Dar de baja' : 'Reactivar'} ${libro.titulo}`
    );

    cambiarEstado.addEventListener('click', () => {

        gestionarEstadoLibro(libro.id);

    });

    acciones.append(
        editar,
        cambiarEstado
    );

    info.append(
        categoria,
        estado,
        titulo,
        autor,
        descripcion,
        datos,
        acciones
    );

    tarjeta.append(
        portada,
        info
    );

    return tarjeta;

}


/* ==========================================================================
   AUTORES Y CATEGORÍAS
   ========================================================================== */

function rellenarSelect(
    select,
    elementos,
    textoInicial,
    obtenerEtiqueta,
    permitirVacio = false
) {

    const fragmento =
        document.createDocumentFragment();

    const inicial = document.createElement('option');

    inicial.value = '';
    inicial.textContent = textoInicial;
    inicial.disabled = !permitirVacio;
    inicial.selected = true;
    inicial.defaultSelected = true;

    fragmento.appendChild(inicial);

    const elementosOrdenados = [...elementos].sort((a, b) =>
        obtenerEtiqueta(a).localeCompare(
            obtenerEtiqueta(b),
            'es',
            { sensitivity: 'base' }
        )
    );

    elementosOrdenados.forEach(elemento => {

        const opcion = document.createElement('option');

        opcion.value = elemento.id;

        opcion.textContent =
            obtenerEtiqueta(elemento);

        fragmento.appendChild(opcion);

    });

    select.replaceChildren(fragmento);

    select.value = '';

}


async function cargarAutoresYCategorias() {

    catalogosDisponibles = false;

    try {

        const [autores, categorias] =
            await Promise.all([

                solicitarDatos(
                    '/autores',
                    {},
                    false
                ),

                solicitarDatos(
                    '/categorias',
                    {},
                    false
                )

            ]);

        if (saliendo) return false;

        if (
            !Array.isArray(autores) ||
            !Array.isArray(categorias) ||
            !autores.every(autor =>
                autor &&
                esIdValido(autor.id) &&
                typeof autor.nombre === 'string' &&
                typeof autor.apellidos === 'string'
            ) ||
            !categorias.every(categoria =>
                categoria &&
                esIdValido(categoria.id) &&
                typeof categoria.nombre === 'string'
            )
        ) {

            throw new Error(
                'La respuesta de autores o categorías no es válida.'
            );

        }

        ['newAuthor', 'editAuthor'].forEach(id => {

            rellenarSelect(
                $(id),
                autores,
                'Selecciona un autor',
                autor => `${autor.nombre} ${autor.apellidos}`
            );

        });

        ['newCategory', 'editCategory'].forEach(id => {

            rellenarSelect(
                $(id),
                categorias,
                'Selecciona una categoría',
                categoria => categoria.nombre
            );

        });

        rellenarSelect(
            $('booksCategory'),
            categorias,
            'Todas las categorías',
            categoria => categoria.nombre,
            true
        );

        $('booksCategory').value =
            filtrosAplicados.categoria;

        catalogosDisponibles =
            autores.length > 0 &&
            categorias.length > 0;

        return catalogosDisponibles;

    } catch (error) {

        gestionarError(
            error,
            'adminBooksMessage',
            'No se han podido cargar los autores o las categorías.'
        );

        return false;

    } finally {

        actualizarDisponibilidad();

    }

}


/* ==========================================================================
   APERTURA Y CIERRE DE FORMULARIOS
   ========================================================================== */

function abrirFormularioNuevo() {

    if (
        cargandoListado ||
        procesando ||
        saliendo ||
        !sesionVerificada ||
        !catalogosDisponibles ||
        !listadoDisponible
    ) {
        return;
    }

    if (!$('newBookFormContainer').hidden) {

        $('newTitle').focus();

        return;

    }

    cerrarFormularioEdicion(false);

    $('newBookForm').reset();

    ocultarMensaje('adminBooksMessage');
    ocultarMensaje('newBookMessage');

    $('newBookFormContainer').hidden = false;

    $('newBookButton').setAttribute(
        'aria-expanded',
        'true'
    );

    desplazarHasta(
        $('newBookFormContainer')
    );

    $('newTitle').focus({
        preventScroll: true
    });

}


function cerrarFormularioNuevo(
    devolverFoco = true
) {

    if (procesando) return;

    $('newBookForm').reset();

    $('newBookFormContainer').hidden = true;

    $('newBookButton').setAttribute(
        'aria-expanded',
        'false'
    );

    ocultarMensaje('newBookMessage');

    if (devolverFoco) {

        $('newBookButton').focus();

    }

}


function cerrarFormularioEdicion(
    devolverFoco = false
) {

    if (procesando) return;

    const id = $('editBookId').value;

    $('editBookForm').reset();

    $('editBookId').value = '';
    instantaneaLibroEditado = null;

    $('adminEditForm').hidden = true;

    actualizarVistaPortada('');

    ocultarMensaje('editBookMessage');

    if (devolverFoco && esIdValido(id)) {

        const boton = $('adminBooks').querySelector(
            `button[data-action="edit"][data-id="${Number(id)}"]`
        );

        boton?.focus();

    }

}


/* ==========================================================================
   OBTENER UN LIBRO
   ========================================================================== */

async function obtenerLibro(id) {

    if (!esIdValido(id)) {

        throw new Error(
            'El identificador del libro no es válido.'
        );

    }

    const libro = await solicitarDatos(
        `/libros/${Number(id)}/admin`
    );

    if (
        !libro ||
        Number(libro.id) !== Number(id) ||
        typeof libro.titulo !== 'string' ||
        ![0, 1].includes(Number(libro.activo))
    ) {

        throw new Error(
            'Los datos del libro no son válidos.'
        );

    }

    return libro;

}


/* ==========================================================================
   CARGAR LIBRO PARA EDITAR
   ========================================================================== */

async function cargarLibroParaEditar(id) {

    if (
        cargandoListado ||
        procesando ||
        saliendo ||
        !sesionVerificada ||
        !catalogosDisponibles ||
        !listadoDisponible
    ) {
        return;
    }

    cerrarFormularioNuevo(false);
    cerrarFormularioEdicion(false);

    ocultarMensaje('adminBooksMessage');

    cambiarEstadoOperacion(true);

    mostrarMensaje(
        'adminBooksMessage',
        'Cargando datos del libro...'
    );

    try {

        const libro = await obtenerLibro(id);

        if (saliendo) return;

        $('editBookId').value = libro.id;
        instantaneaLibroEditado = {
            id: libro.id,
            titulo: libro.titulo ?? '',
            isbn: libro.isbn ?? '',
            isbn_ebook: libro.isbn_ebook ?? null,
            paginas: libro.paginas ?? null,
            descripcion: libro.descripcion ?? '',
            precio: libro.precio ?? '',
            stock: libro.stock ?? '',
            portada: libro.portada ?? null,
            fecha_publicacion:
                typeof libro.fecha_publicacion === 'string'
                    ? libro.fecha_publicacion.split('T')[0]
                    : '',
            activo: Number(libro.activo),
            autor_id: libro.autor_id ?? '',
            categoria_id: libro.categoria_id ?? ''
        };
        $('editTitle').value = libro.titulo ?? '';
        $('editIsbn').value = libro.isbn ?? '';
        $('editIsbnEbook').value = libro.isbn_ebook ?? '';
        $('editPages').value = libro.paginas ?? '';

        $('editDescription').value =
            libro.descripcion ?? '';

        $('editPrice').value = libro.precio ?? '';
        $('editStock').value = libro.stock ?? '';

        $('editPublicationDate').value =
            typeof libro.fecha_publicacion === 'string'
                ? libro.fecha_publicacion.split('T')[0]
                : '';

        $('editAuthor').value =
            libro.autor_id ?? '';

        $('editCategory').value =
            libro.categoria_id ?? '';

        $('editCover').value = '';

        actualizarVistaPortada(libro.portada);

        $('adminEditForm').hidden = false;

        ocultarMensaje('adminBooksMessage');

        if (
            !$('editAuthor').value ||
            !$('editCategory').value
        ) {

            mostrarMensaje(
                'editBookMessage',
                'El autor o la categoría actual no está disponible. Selecciona una opción válida antes de guardar.',
                'error'
            );

        }

    } catch (error) {

        gestionarError(
            error,
            'adminBooksMessage',
            'No se ha podido cargar el libro para editarlo.'
        );

    } finally {

        cambiarEstadoOperacion(false);

        if (
            !saliendo &&
            !$('adminEditForm').hidden
        ) {

            desplazarHasta($('adminEditForm'));

            $('editTitle').focus({
                preventScroll: true
            });

        }

    }

}


/* ==========================================================================
   VALIDACIÓN DE FORMULARIOS
   ========================================================================== */

function validarFecha(fecha) {

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {

        return false;

    }

    if (Number(fecha.slice(0, 4)) < 1000) {

        return false;

    }

    const valor = new Date(
        `${fecha}T00:00:00Z`
    );

    return (
        !Number.isNaN(valor.getTime()) &&
        valor.toISOString().slice(0, 10) === fecha
    );

}


function validarFormulario(prefijo) {

    const titulo = $(`${prefijo}Title`).value.trim();

    const isbn = $(`${prefijo}Isbn`)
        .value
        .trim()
        .replace(/[-\s]/g, '');

    const isbnEbook = $(`${prefijo}IsbnEbook`)
        .value
        .trim()
        .replace(/[-\s]/g, '');

    const paginas = $(`${prefijo}Pages`).value.trim();

    const descripcion =
        $(`${prefijo}Description`).value.trim();

    const precio = $(`${prefijo}Price`).value;

    const stock = $(`${prefijo}Stock`).value;

    const fecha =
        $(`${prefijo}PublicationDate`).value;

    const autor = $(`${prefijo}Author`).value;

    const categoria =
        $(`${prefijo}Category`).value;

    const portada =
        $(`${prefijo}Cover`).files[0];

    if (!titulo || titulo.length > 200) {

        return {
            error: 'El título es obligatorio y no puede superar los 200 caracteres.'
        };

    }

    if (!/^(?:\d{10}|\d{13})$/.test(isbn)) {

        return {
            error: 'El ISBN debe tener 10 o 13 dígitos.'
        };

    }

    if (
        isbnEbook &&
        !/^(?:\d{10}|\d{13})$/.test(isbnEbook)
    ) {

        return {
            error: 'El ISBN e-book debe tener 10 o 13 dígitos.'
        };

    }

    if (
        paginas &&
        (
            !/^\d+$/.test(paginas) ||
            !Number.isSafeInteger(Number(paginas)) ||
            Number(paginas) < 1 ||
            Number(paginas) > MAX_PAGES
        )
    ) {

        return {
            error: 'Las páginas deben ser un número entero entre 1 y 100000.'
        };

    }

    if (!descripcion) {

        return {
            error: 'La descripción es obligatoria.'
        };

    }

    if (
        new TextEncoder()
            .encode(descripcion).length > 65535
    ) {

        return {
            error: 'La descripción supera el tamaño máximo permitido.'
        };

    }

    if (
        !/^\d+(?:\.\d{1,2})?$/.test(precio) ||
        !Number.isFinite(Number(precio)) ||
        Number(precio) < 0 ||
        Number(precio) > MAX_PRICE
    ) {

        return {
            error: 'Introduce un precio válido con un máximo de dos decimales.'
        };

    }

    if (
        !/^\d+$/.test(stock) ||
        !Number.isSafeInteger(Number(stock)) ||
        Number(stock) < 0 ||
        Number(stock) > MAX_STOCK
    ) {

        return {
            error: 'El stock debe ser un número entero válido y no negativo.'
        };

    }

    if (!validarFecha(fecha)) {

        return {
            error: 'Introduce una fecha de publicación válida.'
        };

    }

    if (!esIdValido(autor)) {

        return {
            error: 'Selecciona un autor válido.'
        };

    }

    if (!esIdValido(categoria)) {

        return {
            error: 'Selecciona una categoría válida.'
        };

    }

    if (prefijo === 'new' && !portada) {

        return {
            error: 'Debes seleccionar una portada.'
        };

    }

    if (portada) {

        if (
            !COVER_TYPES.includes(portada.type) ||
            !/\.(?:jpe?g|png)$/i.test(portada.name)
        ) {

            return {
                error: 'La portada debe ser una imagen JPG o PNG.'
            };

        }

        if (
            portada.size === 0 ||
            portada.size > MAX_COVER_SIZE
        ) {

            return {
                error: 'La portada debe contener datos y no puede superar los 5 MB.'
            };

        }

    }

    const datos = new FormData();

    datos.append('titulo', titulo);
    datos.append('isbn', isbn);
    datos.append('isbn_ebook', isbnEbook);
    datos.append('paginas', paginas);
    datos.append('descripcion', descripcion);
    datos.append('precio', precio);
    datos.append('stock', stock);
    datos.append('fecha_publicacion', fecha);
    datos.append('autor_id', autor);
    datos.append('categoria_id', categoria);

    if (portada) {

        datos.append('portada', portada);

    }

    return { datos };

}


/* ==========================================================================
   CREAR LIBRO
   ========================================================================== */

async function crearLibro(event) {

    event.preventDefault();

    await guardarLibro('new');

}


/* ==========================================================================
   ACTUALIZAR LIBRO
   ========================================================================== */

async function actualizarLibro(event) {

    event.preventDefault();

    await guardarLibro('edit');

}


/* ==========================================================================
   GUARDAR LIBRO
   ========================================================================== */

async function guardarLibro(prefijo) {

    if (
        cargandoListado ||
        procesando ||
        saliendo ||
        !sesionVerificada ||
        !catalogosDisponibles
    ) {
        return;
    }

    const creando = prefijo === 'new';

    const formulario = creando
        ? $('newBookForm')
        : $('editBookForm');

    const boton = creando
        ? $('createBookButton')
        : $('updateBookButton');

    const mensajeId = creando
        ? 'newBookMessage'
        : 'editBookMessage';

    const id = creando
        ? null
        : $('editBookId').value;

    ocultarMensaje(mensajeId);
    ocultarMensaje('adminBooksMessage');

    if (!formulario.reportValidity()) return;

    if (!creando && !esIdValido(id)) {

        mostrarMensaje(
            mensajeId,
            'El identificador del libro no es válido.',
            'error'
        );

        return;

    }

    const validacion = validarFormulario(prefijo);

    if (validacion.error) {

        mostrarMensaje(
            mensajeId,
            validacion.error,
            'error'
        );

        return;

    }

    if (!creando && !instantaneaLibroEditado) {

        mostrarMensaje(
            mensajeId,
            'No se ha podido conservar la referencia original. Recarga el libro antes de guardarlo.',
            'error'
        );

        return;

    }

    if (!creando) {

        validacion.datos.append(
            'original_libro',
            JSON.stringify(instantaneaLibroEditado)
        );

    }

    const textoOriginal = boton.textContent;

    let guardado = false;

    cambiarEstadoOperacion(true);

    boton.textContent = creando
        ? 'Creando libro...'
        : 'Guardando cambios...';

    try {

        const resultado = await solicitarDatos(

            creando
                ? '/libros'
                : `/libros/${Number(id)}`,

            {
                method: creando ? 'POST' : 'PUT',
                body: validacion.datos
            }

        );

        if (saliendo) return;

        if (
            typeof resultado.mensaje !== 'string' ||
            (
                creando &&
                !esIdValido(resultado.libroId)
            )
        ) {

            throw new Error(
                'La respuesta del servidor no es válida.'
            );

        }

        guardado = true;

        const listadoActualizado =
            await cargarLibros();

        if (saliendo) return;

        if (listadoActualizado) {

            mostrarMensaje(
                'adminBooksMessage',
                creando
                    ? 'Libro creado correctamente.'
                    : 'Libro actualizado correctamente.',
                'success'
            );

        } else {

            mostrarMensaje(
                'adminBooksMessage',
                'El libro se ha guardado, pero no se ha podido actualizar el listado. Recarga la página.',
                'error'
            );

        }

    } catch (error) {

        gestionarError(
            error,
            mensajeId,
            creando
                ? 'No se ha podido crear el libro.'
                : 'No se ha podido actualizar el libro.'
        );

    } finally {

        boton.textContent = textoOriginal;

        cambiarEstadoOperacion(false);

        if (guardado && !saliendo) {

            if (creando) {

                cerrarFormularioNuevo(false);

            } else {

                cerrarFormularioEdicion(false);

            }

            desplazarHasta(
                $('adminBooksMessage')
            );

        }

    }

}


/* ==========================================================================
   DAR DE BAJA Y REACTIVAR
   ========================================================================== */

async function gestionarEstadoLibro(id) {

    if (
        cargandoListado ||
        procesando ||
        saliendo ||
        !sesionVerificada ||
        !listadoDisponible
    ) {
        return;
    }

    ocultarMensaje('adminBooksMessage');

    cambiarEstadoOperacion(true);

    let estadoActualizado = false;

    try {

        const libro = await obtenerLibro(id);

        if (saliendo) return;

        const activo = Number(libro.activo) === 1;

        const mensaje = activo
            ? `¿Seguro que quieres dar de baja "${libro.titulo}"?`
            : `¿Quieres reactivar "${libro.titulo}"?`;

        if (!window.confirm(mensaje)) {

            return;

        }

        await solicitarDatos(

            activo
                ? `/libros/${Number(id)}`
                : `/libros/${Number(id)}/reactivar`,

            {
                method: activo ? 'DELETE' : 'PATCH'
            }

        );

        if (saliendo) return;

        estadoActualizado = true;

        const listadoActualizado =
            await cargarLibros();

        if (saliendo) return;

        if (listadoActualizado) {

            mostrarMensaje(
                'adminBooksMessage',
                activo
                    ? 'Libro dado de baja correctamente.'
                    : 'Libro reactivado correctamente.',
                'success'
            );

        } else {

            mostrarMensaje(
                'adminBooksMessage',
                'El estado del libro se ha actualizado, pero no se ha podido recargar el listado. Recarga la página.',
                'error'
            );

        }

        desplazarHasta(
            $('adminBooksMessage')
        );

    } catch (error) {

        gestionarError(
            error,
            'adminBooksMessage',
            'No se ha podido cambiar el estado del libro.'
        );

    } finally {

        cambiarEstadoOperacion(false);

        if (
            estadoActualizado &&
            !saliendo &&
            Number($('editBookId').value) === Number(id)
        ) {

            cerrarFormularioEdicion(false);

        }

    }

}
