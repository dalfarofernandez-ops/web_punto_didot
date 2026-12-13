
/* ==========================================================================
   PUNTO DIDOT · INICIO DE SESIÓN
   Autenticación y gestión de sesión del usuario
   ========================================================================== */

const LOGIN_API = 'http://localhost:3000/api/usuarios/login';

document.addEventListener('DOMContentLoaded', () => {

    /* 01 · ELEMENTOS DEL DOM */

    const form = document.getElementById('loginForm');
    const message = document.getElementById('loginMessage');

    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const submitButton = document.getElementById('loginSubmitButton');

    if (
        !form ||
        !message ||
        !emailInput ||
        !passwordInput ||
        !submitButton
    ) {
        console.error(
            'No se han encontrado los elementos del formulario de inicio de sesión.'
        );

        return;
    }

    const originalButtonText = submitButton.textContent.trim();

    let procesando = false;

    /* 02 · MENSAJES DEL FORMULARIO */

    function mostrarMensaje(texto, esError = true) {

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

    /* 03 · ESTADO DE CARGA */

    function cambiarEstado(cargando) {

        procesando = cargando;

        submitButton.disabled = cargando;
        emailInput.disabled = cargando;
        passwordInput.disabled = cargando;

        submitButton.textContent = cargando
            ? 'Iniciando sesión...'
            : originalButtonText;

        if (cargando) {
            form.setAttribute('aria-busy', 'true');
        } else {
            form.removeAttribute('aria-busy');
        }
    }

    /* 04 · VALIDACIÓN DE LA RESPUESTA */

    function respuestaValida(data) {

        if (!data || typeof data !== 'object') {
            return false;
        }

        const { token, usuario } = data;

        return (
            typeof token === 'string' &&
            token.trim().length > 0 &&
            usuario &&
            Number.isSafeInteger(usuario.id) &&
            usuario.id > 0 &&
            typeof usuario.nombre === 'string' &&
            typeof usuario.apellidos === 'string' &&
            typeof usuario.email === 'string' &&
            ['admin', 'editor', 'cliente'].includes(usuario.rol)
        );
    }

    /* 05 · ALMACENAMIENTO DE LA SESIÓN */

    function guardarSesion(token, usuario) {

        try {

            localStorage.setItem(
                'puntoDidotUser',
                JSON.stringify(usuario)
            );

            localStorage.setItem(
                'puntoDidotToken',
                token
            );

        } catch {

            try {
                localStorage.removeItem('puntoDidotUser');
                localStorage.removeItem('puntoDidotToken');
            } catch {
                // El almacenamiento puede no estar disponible.
            }

            throw new Error(
                'No se ha podido guardar la sesión en el navegador.'
            );
        }
    }

    /* 06 · INICIO DE SESIÓN */

    form.addEventListener('submit', async event => {

        event.preventDefault();

        if (procesando) return;

        ocultarMensaje();

        /* Obtener y normalizar las credenciales */

        const email = emailInput.value.trim().toLowerCase();
        const password = passwordInput.value;

        /* Validar los campos */

        if (!email || !password) {

            mostrarMensaje(
                'Introduce tu correo electrónico y contraseña.'
            );

            return;
        }

        if (email.length > 150) {

            mostrarMensaje(
                'El correo electrónico no puede superar los 150 caracteres.'
            );

            return;
        }

        if (!form.reportValidity()) return;

        cambiarEstado(true);

        let sesionIniciada = false;

        try {

            /* Enviar credenciales al backend */

            const response = await fetch(LOGIN_API, {

                method: 'POST',

                headers: {
                    'Content-Type': 'application/json'
                },

                body: JSON.stringify({
                    email,
                    password
                })

            });

            /* Procesar la respuesta */

            const data = await response.json().catch(() => null);

            if (response.status === 429) {

                throw new Error(
                    typeof data?.error === 'string'
                        ? data.error
                        : 'Demasiados intentos. Inténtalo más tarde.'
                );
            }

            if (!response.ok) {

                throw new Error(
                    typeof data?.error === 'string'
                        ? data.error
                        : 'No se ha podido iniciar sesión.'
                );
            }

            if (!respuestaValida(data)) {

                throw new Error(
                    'La respuesta de autenticación no es válida.'
                );
            }

            /* Guardar la sesión */

            guardarSesion(data.token, data.usuario);

            /* Limpiar la contraseña */

            passwordInput.value = '';

            /* Confirmar el inicio de sesión */

            mostrarMensaje(
                'Inicio de sesión correcto.',
                false
            );

            /* Redirigir a la librería */

            window.location.replace('libreria.html');

            sesionIniciada = true;

        } catch (error) {

            const texto = error instanceof TypeError
                ? 'No se ha podido conectar con el servidor. Inténtalo de nuevo.'
                : error.message || 'Se ha producido un error inesperado.';

            mostrarMensaje(texto);

        } finally {

            if (!sesionIniciada) {
                cambiarEstado(false);
            }
        }

    });

});
