
/* ==========================================================================
   PUNTO DIDOT · REGISTRO
   Creación de cuentas de usuario
   ========================================================================== */

const REGISTER_API = 'http://localhost:3000/api/usuarios';

document.addEventListener('DOMContentLoaded', () => {

    /* 01 · ELEMENTOS DEL DOM */

    const form = document.getElementById('registerForm');
    const message = document.getElementById('registerMessage');

    const nombreInput = document.getElementById('nombre');
    const apellidosInput = document.getElementById('apellidos');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');

    const submitButton = document.getElementById('registerSubmitButton');

    if (
        !form ||
        !message ||
        !nombreInput ||
        !apellidosInput ||
        !emailInput ||
        !passwordInput ||
        !submitButton
    ) {

        console.error(
            'No se han encontrado los elementos del formulario de registro.'
        );

        return;
    }

    const originalButtonText = submitButton.textContent.trim();

    let procesando = false;
    let cuentaCreada = false;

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

        nombreInput.disabled = cargando;
        apellidosInput.disabled = cargando;
        emailInput.disabled = cargando;
        passwordInput.disabled = cargando;
        submitButton.disabled = cargando;

        submitButton.textContent = cargando
            ? 'Creando cuenta...'
            : originalButtonText;

        if (cargando) {
            form.setAttribute('aria-busy', 'true');
        } else {
            form.removeAttribute('aria-busy');
        }
    }

    /* 04 · VALIDACIÓN DE LOS DATOS */

    function validarDatos(nombre, apellidos, email, password) {

        if (!nombre || !apellidos || !email || !password) {

            return 'Todos los campos son obligatorios.';
        }

        if (nombre.length > 100) {

            return 'El nombre no puede superar los 100 caracteres.';
        }

        if (apellidos.length > 150) {

            return 'Los apellidos no pueden superar los 150 caracteres.';
        }

        if (email.length > 150) {

            return 'El correo electrónico no puede superar los 150 caracteres.';
        }

        const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formatoEmail.test(email)) {

            return 'El formato del correo electrónico no es válido.';
        }

        if (password.length < 8) {

            return 'La contraseña debe tener al menos 8 caracteres.';
        }

        const passwordBytes = new TextEncoder()
            .encode(password).length;

        if (passwordBytes > 72) {

            return 'La contraseña no puede superar los 72 bytes.';
        }

        return null;
    }

    /* 05 · VALIDACIÓN DE LA RESPUESTA */

    function respuestaValida(data) {

        return (
            data &&
            typeof data === 'object' &&
            Number.isSafeInteger(data.usuarioId) &&
            data.usuarioId > 0
        );
    }

    /* 06 · REGISTRO DE USUARIO */

    form.addEventListener('submit', async event => {

        event.preventDefault();

        if (procesando || cuentaCreada) return;

        ocultarMensaje();

        /* Obtener y normalizar los datos */

        const nombre = nombreInput.value.trim();
        const apellidos = apellidosInput.value.trim();
        const email = emailInput.value.trim().toLowerCase();
        const password = passwordInput.value;

        /* Validar los datos */

        const errorValidacion = validarDatos(
            nombre,
            apellidos,
            email,
            password
        );

        if (errorValidacion) {

            mostrarMensaje(errorValidacion);

            return;
        }

        if (!form.reportValidity()) return;

        cambiarEstado(true);

        try {

            /* Enviar los datos al backend */

            const response = await fetch(REGISTER_API, {

                method: 'POST',

                headers: {
                    'Content-Type': 'application/json'
                },

                body: JSON.stringify({
                    nombre,
                    apellidos,
                    email,
                    password
                })

            });

            /* Procesar la respuesta */

            const data = await response.json().catch(() => null);

            /* Correo electrónico duplicado */

            if (response.status === 409) {

                throw new Error(
                    typeof data?.error === 'string'
                        ? data.error
                        : 'El correo electrónico ya está registrado.'
                );
            }

            /* Límite de solicitudes */

            if (response.status === 429) {

                throw new Error(
                    typeof data?.error === 'string'
                        ? data.error
                        : 'Demasiados intentos. Inténtalo más tarde.'
                );
            }

            /* Otros errores del servidor */

            if (!response.ok) {

                throw new Error(
                    typeof data?.error === 'string'
                        ? data.error
                        : 'No se ha podido crear la cuenta.'
                );
            }

            /* Validar la creación de la cuenta */

            if (
                response.status !== 201 ||
                !respuestaValida(data)
            ) {

                throw new Error(
                    'No se ha podido confirmar la creación de la cuenta. Intenta iniciar sesión antes de repetir el registro.'
                );
            }

            /* Confirmar el registro */

            cuentaCreada = true;

            form.reset();

            form.removeAttribute('aria-busy');

            submitButton.textContent = 'Cuenta creada';

            mostrarMensaje(
                'Cuenta creada correctamente. Redirigiendo al inicio de sesión...',
                false
            );

            /* Redirigir al inicio de sesión */

            window.setTimeout(() => {

                window.location.replace('login.html');

            }, 1500);

        } catch (error) {

            cambiarEstado(false);

            const texto = error instanceof TypeError
                ? 'No se ha podido conectar con el servidor. Inténtalo de nuevo.'
                : error.message || 'Se ha producido un error inesperado.';

            mostrarMensaje(texto);

        } finally {

            if (!cuentaCreada) {

                cambiarEstado(false);
            }
        }

    });

});
