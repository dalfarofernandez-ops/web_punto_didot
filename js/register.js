document.addEventListener('DOMContentLoaded', () => {

    const form = document.getElementById('registerForm');
    const message = document.getElementById('registerMessage');

    // Comprobar que los elementos existen
    if (!form || !message) {
        console.error('No se ha encontrado el formulario de registro.');
        return;
    }

    form.addEventListener('submit', async event => {

        event.preventDefault();

        message.hidden = true;
        message.textContent = '';

        // Evitar envíos duplicados
        const submitButton = form.querySelector('button[type="submit"]');

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = 'Creando cuenta...';
        }

        const formData = new FormData(form);

        const nombre = formData.get('nombre');
        const apellidos = formData.get('apellidos');
        const email = formData.get('email');
        const password = formData.get('password');

        try {

            const response = await fetch(
                'http://localhost:3000/api/usuarios',
                {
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
                }
            );

            // Intentar leer la respuesta del servidor
            let data = {};

            try {
                data = await response.json();
            } catch {
                data = {};
            }

            if (!response.ok) {
                throw new Error(
                    data.error || 'No se ha podido crear la cuenta'
                );
            }

            alert('Cuenta creada correctamente.');

            window.location.href = 'login.html';

        } catch (error) {

            console.error('Error al registrar usuario:', error);

            message.textContent =
                error.message || 'Ha ocurrido un error al registrarte.';

            message.hidden = false;

            // Permitir volver a intentarlo
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = 'Crear cuenta';
            }

        }

    });

});