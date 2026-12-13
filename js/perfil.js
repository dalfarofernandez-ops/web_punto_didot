
/* ==========================================================================
   PUNTO DIDOT · MI PERFIL
   Consulta y actualización de datos personales
   ========================================================================== */

const PROFILE_API = 'http://localhost:3000/api/usuarios/perfil';

document.addEventListener('DOMContentLoaded', () => {

    /* 01 · ELEMENTOS DEL DOM */

    const form = document.getElementById('profileForm');
    const message = document.getElementById('profileMessage');
    const saveButton = document.getElementById('saveProfileButton');

    const nameInput = document.getElementById('profileName');
    const surnameInput = document.getElementById('profileSurname');
    const emailInput = document.getElementById('profileEmail');

    if (!form || !message || !saveButton ||
        !nameInput || !surnameInput || !emailInput) {
        return;
    }

    const fields = [nameInput, surnameInput, emailInput];
    const originalButtonText = saveButton.textContent.trim();

    let perfilCargado = false;
    let procesando = false;

    /* 02 · AUTENTICACIÓN */

    const token = localStorage.getItem('puntoDidotToken');

    function cerrarSesion() {
        localStorage.removeItem('puntoDidotToken');
        localStorage.removeItem('puntoDidotUser');

        window.location.replace('login.html');
    }

    if (!token) {
        cerrarSesion();
        return;
    }

    /* 03 · MENSAJES Y ESTADOS */

    function mostrarMensaje(texto, esError = false) {
        message.textContent = texto;
        message.hidden = false;

        message.classList.toggle('error', esError);
        message.classList.toggle('success', !esError);
    }

    function ocultarMensaje() {
        message.textContent = '';
        message.hidden = true;
        message.classList.remove('error', 'success');
    }

    function cambiarEstado(cargando, texto = originalButtonText) {
        procesando = cargando;

        saveButton.disabled = cargando || !perfilCargado;
        saveButton.textContent = texto;

        fields.forEach(field => {
            field.disabled = cargando || !perfilCargado;
        });

        if (cargando) {
            form.setAttribute('aria-busy', 'true');
        } else {
            form.removeAttribute('aria-busy');
        }
    }

    function obtenerMensajeError(error) {
        if (error instanceof TypeError) {
            return 'No se ha podido conectar con el servidor. Inténtalo de nuevo.';
        }

        return error.message || 'Se ha producido un error inesperado.';
    }

    /* 04 · COMUNICACIÓN CON LA API */

    async function solicitarPerfil(options = {}) {

        const response = await fetch(PROFILE_API, {
            ...options,
            headers: {
                ...options.headers,
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.status === 401) {
            cerrarSesion();
            return null;
        }

        const data = await response.json().catch(() => null);

        if (!response.ok) {
            throw new Error(
                typeof data?.error === 'string'
                    ? data.error
                    : 'No se ha podido completar la operación.'
            );
        }

        if (!data || typeof data !== 'object') {
            throw new Error('La respuesta del servidor no es válida.');
        }

        return data;
    }

    /* 05 · CARGA DEL PERFIL */

    async function cargarPerfil() {

        ocultarMensaje();
        cambiarEstado(true, 'Cargando perfil...');

        try {
            const data = await solicitarPerfil();

            if (!data) return;

            const usuario = data.usuario;

            if (!usuario ||
                typeof usuario.nombre !== 'string' ||
                typeof usuario.apellidos !== 'string' ||
                typeof usuario.email !== 'string') {

                throw new Error('No se han recibido correctamente los datos del perfil.');
            }

            nameInput.value = usuario.nombre;
            surnameInput.value = usuario.apellidos;
            emailInput.value = usuario.email;

            perfilCargado = true;

        } catch (error) {

            mostrarMensaje(obtenerMensajeError(error), true);

        } finally {

            cambiarEstado(false);
        }
    }

    /* 06 · ACTUALIZACIÓN DE LA SESIÓN LOCAL */

    function actualizarUsuarioLocal(datos) {

        try {
            let usuarioGuardado = {};

            try {
                const contenido = JSON.parse(
                    localStorage.getItem('puntoDidotUser') || '{}'
                );

                if (contenido &&
                    typeof contenido === 'object' &&
                    !Array.isArray(contenido)) {

                    usuarioGuardado = contenido;
                }

            } catch {
                usuarioGuardado = {};
            }

            localStorage.setItem(
                'puntoDidotUser',
                JSON.stringify({
                    ...usuarioGuardado,
                    ...datos
                })
            );

        } catch {
            console.warn('No se han podido actualizar los datos locales del usuario.');
        }
    }

    /* 07 · GUARDADO DEL PERFIL */

    form.addEventListener('submit', async event => {

        event.preventDefault();

        if (procesando || !perfilCargado) return;

        ocultarMensaje();

        const nombre = nameInput.value.trim();
        const apellidos = surnameInput.value.trim();
        const email = emailInput.value.trim();

        if (!nombre || !apellidos || !email) {

            mostrarMensaje(
                'Debes completar todos los campos.',
                true
            );

            return;
        }

        if (!form.reportValidity()) return;

        const datos = {
            nombre,
            apellidos,
            email
        };

        cambiarEstado(true, 'Guardando cambios...');

        try {

            const data = await solicitarPerfil({
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(datos)
            });

            if (!data) return;

            nameInput.value = nombre;
            surnameInput.value = apellidos;
            emailInput.value = email;

            actualizarUsuarioLocal(datos);

            mostrarMensaje('Perfil actualizado correctamente.');

        } catch (error) {

            mostrarMensaje(obtenerMensajeError(error), true);

        } finally {

            cambiarEstado(false);
        }
    });

    /* 08 · INICIALIZACIÓN */

    cargarPerfil();

});
