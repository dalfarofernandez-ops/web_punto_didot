document.addEventListener('DOMContentLoaded', () => {

    const form = document.getElementById('loginForm');
    const message = document.getElementById('loginMessage');

    if (!form || !message) {
        console.error('No se ha encontrado el formulario de inicio de sesión.');
        return;
    }

    form.addEventListener('submit', async event => {

        event.preventDefault();

        message.hidden = true;
        message.textContent = '';

        const submitButton = form.querySelector('button[type="submit"]');

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = 'Iniciando sesión...';
        }

        const formData = new FormData(form);

        const email = formData.get('email');
        const password = formData.get('password');

        try {

            const response = await fetch(
                'http://localhost:3000/api/usuarios/login',
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        email,
                        password
                    })
                }
            );

            let data;

            try {
                data = await response.json();
            } catch {
                throw new Error('Respuesta no válida del servidor.');
            }

            if (!response.ok) {
                throw new Error(
                    data.error || 'No se ha podido iniciar sesión.'
                );
            }

            // Comprobar que la respuesta contiene los datos necesarios
            if (!data.token || !data.usuario) {
                throw new Error('La respuesta de autenticación no es válida.');
            }

            // Guardar sesión
            localStorage.setItem(
                'puntoDidotUser',
                JSON.stringify(data.usuario)
            );

            localStorage.setItem(
                'puntoDidotToken',
                data.token
            );

            alert('Inicio de sesión correcto.');

            window.location.href = 'libreria.html';

        } catch (error) {

            console.error('Error al iniciar sesión:', error);

            // Mensaje amigable para el usuario
            message.textContent =
                error.message === 'Failed to fetch'
                    ? 'No se ha podido conectar con el servidor. Inténtalo de nuevo.'
                    : error.message;

            message.hidden = false;

            // Permitir reintentar
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = 'Iniciar sesión';
            }

        }

    });

});