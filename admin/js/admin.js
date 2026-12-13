
const ADMIN_API = 'http://localhost:3000/api';

const TOKEN_KEY = 'puntoDidotToken';
const USER_KEY = 'puntoDidotUser';


document.addEventListener('DOMContentLoaded', async () => {

    const adminLogout = document.getElementById('adminLogout');
    const dashboardMessage = document.getElementById('dashboardMessage');
    const dashboardStats = document.getElementById('dashboardStats');

    const totalBooks = document.getElementById('totalBooks');
    const totalUsers = document.getElementById('totalUsers');
    const totalOrders = document.getElementById('totalOrders');


    /* ========================================
       COMPROBAR ELEMENTOS DEL DOM
    ======================================== */

    if (
        !adminLogout ||
        !dashboardMessage ||
        !dashboardStats ||
        !totalBooks ||
        !totalUsers ||
        !totalOrders
    ) {

        console.error(
            'No se han encontrado los elementos del Dashboard.'
        );

        return;

    }


    /* ========================================
       GESTIÓN DE MENSAJES
    ======================================== */

    function mostrarMensaje(mensaje, tipo = 'info') {

        dashboardMessage.classList.remove(
            'is-error',
            'is-success'
        );

        if (tipo === 'error') {
            dashboardMessage.classList.add('is-error');
        }

        if (tipo === 'success') {
            dashboardMessage.classList.add('is-success');
        }

        dashboardMessage.textContent = mensaje;
        dashboardMessage.hidden = false;

    }


    function ocultarMensaje() {

        dashboardMessage.textContent = '';

        dashboardMessage.classList.remove(
            'is-error',
            'is-success'
        );

        dashboardMessage.hidden = true;

    }


    /* ========================================
       ESTADO DE CARGA
    ======================================== */

    function cambiarEstadoCarga(cargando) {

        dashboardStats.setAttribute(
            'aria-busy',
            String(cargando)
        );

    }


    function limpiarEstadisticas() {

        totalBooks.textContent = '—';
        totalUsers.textContent = '—';
        totalOrders.textContent = '—';

    }


    /* ========================================
       GESTIÓN DE SESIÓN
    ======================================== */

    const controladorPeticiones = new AbortController();

    let saliendo = false;


    function limpiarSesion() {

        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);

    }


    function redirigirLogin() {

        saliendo = true;

        controladorPeticiones.abort();

        limpiarSesion();

        window.location.replace('../login.html');

    }


    function denegarAcceso() {

        saliendo = true;

        controladorPeticiones.abort();

        window.location.replace('../index.html');

    }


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


    /* ========================================
       CIERRE DE SESIÓN
    ======================================== */

    adminLogout.addEventListener('click', () => {

        saliendo = true;

        adminLogout.disabled = true;

        controladorPeticiones.abort();

        limpiarEstadisticas();

        limpiarSesion();

        window.location.replace('../index.html');

    });


    /* ========================================
       COMPROBACIÓN INICIAL
    ======================================== */

    const token = localStorage.getItem(TOKEN_KEY);
    const usuario = obtenerUsuario();

    if (!token || !token.trim() || !usuario) {

        redirigirLogin();

        return;

    }


    if (usuario.rol !== 'admin') {

        denegarAcceso();

        return;

    }


    /* ========================================
       PETICIONES A LA API
    ======================================== */

    async function solicitarDatos(endpoint) {

        const respuesta = await fetch(

            `${ADMIN_API}${endpoint}`,

            {
                method: 'GET',

                headers: {
                    Accept: 'application/json',
                    Authorization: `Bearer ${token}`
                },

                cache: 'no-store',

                signal: controladorPeticiones.signal
            }

        );


        if (!respuesta.ok) {

            const error = new Error(
                'No se han podido obtener los datos.'
            );

            error.status = respuesta.status;

            throw error;

        }


        const datos = await respuesta.json().catch(
            () => null
        );


        if (datos === null) {

            throw new Error(
                'El servidor ha devuelto una respuesta no válida.'
            );

        }

        return datos;

    }


    /* ========================================
       VERIFICAR SESIÓN CON EL BACKEND
    ======================================== */

    async function verificarSesion() {

        const datos = await solicitarDatos(
            '/usuarios/perfil'
        );

        if (saliendo) {
            return false;
        }


        const perfil = datos?.usuario;


        if (
            !perfil ||
            typeof perfil !== 'object' ||
            !Number.isSafeInteger(perfil.id) ||
            perfil.id !== usuario.id ||
            typeof perfil.rol !== 'string'
        ) {

            redirigirLogin();

            return false;

        }


        if (perfil.rol !== 'admin') {

            localStorage.setItem(
                USER_KEY,
                JSON.stringify(perfil)
            );

            denegarAcceso();

            return false;

        }


        localStorage.setItem(
            USER_KEY,
            JSON.stringify(perfil)
        );

        return true;

    }


    /* ========================================
       VALIDAR ESTADÍSTICAS
    ======================================== */

    function validarEstadisticas(datos) {

        if (
            !datos ||
            typeof datos !== 'object' ||
            Array.isArray(datos)
        ) {

            return false;

        }


        return [

            datos.totalLibros,
            datos.totalUsuarios,
            datos.totalPedidos

        ].every(valor =>

            Number.isSafeInteger(valor) &&
            valor >= 0

        );

    }


    /* ========================================
       CARGAR ESTADÍSTICAS
    ======================================== */

    async function cargarEstadisticas() {

        limpiarEstadisticas();

        cambiarEstadoCarga(true);

        mostrarMensaje(
            'Cargando estadísticas del panel...'
        );


        try {

            /* 01 · VERIFICAR SESIÓN */

            const sesionValida = await verificarSesion();

            if (!sesionValida || saliendo) {
                return;
            }


            /* 02 · SOLICITAR ESTADÍSTICAS */

            const estadisticas = await solicitarDatos(
                '/admin/estadisticas'
            );


            if (saliendo) {
                return;
            }


            /* 03 · VALIDAR RESPUESTA */

            if (!validarEstadisticas(estadisticas)) {

                throw new Error(
                    'El formato de las estadísticas no es válido.'
                );

            }


            /* 04 · MOSTRAR ESTADÍSTICAS */

            totalBooks.textContent =
                estadisticas.totalLibros;

            totalUsers.textContent =
                estadisticas.totalUsuarios;

            totalOrders.textContent =
                estadisticas.totalPedidos;


            ocultarMensaje();


        } catch (error) {

            /* 05 · GESTIONAR ERRORES */

            if (
                saliendo ||
                error.name === 'AbortError'
            ) {

                return;

            }


            limpiarEstadisticas();


            if (error.status === 401) {

                redirigirLogin();

                return;

            }


            if (error.status === 403) {

                denegarAcceso();

                return;

            }


            if (error instanceof TypeError) {

                mostrarMensaje(
                    'No se ha podido conectar con el servidor. ' +
                    'Comprueba que el backend está funcionando.',
                    'error'
                );

            } else {

                mostrarMensaje(
                    'No se han podido cargar las estadísticas ' +
                    'del panel. Inténtalo de nuevo más tarde.',
                    'error'
                );

            }


            console.error(
                'Error al cargar las estadísticas:',
                error.message
            );


        } finally {

            cambiarEstadoCarga(false);

        }

    }


    /* ========================================
       INICIALIZACIÓN DEL DASHBOARD
    ======================================== */

    await cargarEstadisticas();

});
