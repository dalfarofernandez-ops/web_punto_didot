document.addEventListener('DOMContentLoaded', () => {

    const form = document.getElementById('profileForm');
    const message = document.getElementById('profileMessage');
    const saveButton = document.getElementById('saveProfileButton');

    const token = localStorage.getItem('puntoDidotToken');

    if (!token) {
        window.location.href = 'login.html';
        return;
    }

    async function cargarPerfil() {

        try {
            const response = await fetch(
                'http://localhost:3000/api/usuarios/perfil',
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (response.status === 401) {
                localStorage.removeItem('puntoDidotToken');
                localStorage.removeItem('puntoDidotUser');
                window.location.href = 'login.html';
                return;
            }

            if (!response.ok) {
                throw new Error(
                    data.error || 'No se ha podido cargar el perfil'
                );
            }

            document.getElementById('profileName').value =
                data.usuario.nombre;

            document.getElementById('profileSurname').value =
                data.usuario.apellidos;

            document.getElementById('profileEmail').value =
                data.usuario.email;

        } catch (error) {
            mostrarMensaje(error.message, true);
        }
    }

    function mostrarMensaje(texto, esError = false) {
        message.textContent = texto;
        message.hidden = false;
        message.classList.toggle('error', esError);
    }

    form.addEventListener('submit', async event => {

        event.preventDefault();

        message.hidden = true;
        saveButton.disabled = true;

        const nombre =
            document.getElementById('profileName').value.trim();

        const apellidos =
            document.getElementById('profileSurname').value.trim();

        const email =
            document.getElementById('profileEmail').value.trim();

        try {
            const response = await fetch(
                'http://localhost:3000/api/usuarios/perfil',
                {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        nombre,
                        apellidos,
                        email
                    })
                }
            );

            const data = await response.json();

            if (response.status === 401) {
                localStorage.removeItem('puntoDidotToken');
                localStorage.removeItem('puntoDidotUser');
                window.location.href = 'login.html';
                return;
            }

            if (!response.ok) {
                throw new Error(
                    data.error || 'No se ha podido actualizar el perfil'
                );
            }

            const usuarioGuardado = JSON.parse(
                localStorage.getItem('puntoDidotUser') || '{}'
            );

            usuarioGuardado.nombre = nombre;
            usuarioGuardado.apellidos = apellidos;
            usuarioGuardado.email = email;

            localStorage.setItem(
                'puntoDidotUser',
                JSON.stringify(usuarioGuardado)
            );

            mostrarMensaje('Perfil actualizado correctamente.');

        } catch (error) {
            mostrarMensaje(error.message, true);
        } finally {
            saveButton.disabled = false;
        }

    });

    cargarPerfil();

});