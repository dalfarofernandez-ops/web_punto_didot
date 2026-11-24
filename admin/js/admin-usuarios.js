function escaparHTML(valor) {
    return String(valor).replace(/[&<>"']/g, caracter => {
        const caracteres = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        };

        return caracteres[caracter];
    });
}

document.addEventListener('DOMContentLoaded', () => {

    cargarUsuarios();

    const botonCancelar = document.getElementById('cancelUserButton');

    if (botonCancelar) {
        botonCancelar.addEventListener('click', () => {

            document.getElementById('userFormContainer').hidden = true;
            document.getElementById('userForm').reset();
            document.getElementById('userId').value = '';

        });
    }

});


async function cargarUsuarios() {

    const container =
        document.getElementById('adminUsers');

    try {

        const token = localStorage.getItem('puntoDidotToken');

        const response = await fetch(
            'http://localhost:3000/api/usuarios/admin',
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {
            throw new Error(
                'No se han podido obtener los usuarios'
            );
        }

        const usuarios = await response.json();

        if (usuarios.length === 0) {

            container.innerHTML = `
                <p>
                    No hay usuarios registrados.
                </p>
            `;

            return;
        }

        container.innerHTML = '';

        usuarios.forEach(usuario => {

            const user =
                document.createElement('article');

            user.classList.add(
                'admin-author-card'
            );

            user.innerHTML = `

                <div class="admin-author-main">

                    <div class="admin-author-heading">

                        <p class="admin-author-category">
                            Usuario
                        </p>

                        <p class="admin-book-status ${
                            usuario.activo
                                ? 'active'
                                : 'inactive'
                        }">
                            ${
                                usuario.activo
                                    ? 'Activo'
                                    : 'Dado de baja'
                            }
                        </p>

                    </div>

                    <h2 class="admin-author-name">
                        ${escaparHTML(usuario.nombre)}
                        ${escaparHTML(usuario.apellidos)}
                    </h2>

                    <p class="admin-author-biography">
                        ${escaparHTML(usuario.email)}
                    </p>

                    <div class="admin-author-data">

                        <span>
                            ID: ${escaparHTML(usuario.id)}
                        </span>

                        <span>
                            Rol: ${escaparHTML(usuario.rol)}
                        </span>

                        <span>
                            Registrado:
                            ${escaparHTML(
                                new Date(usuario.fecha_registro).toLocaleDateString('es-ES')
                            )}
                        </span>

                    </div>

                </div>

                <div class="admin-author-actions">

                    <button
                        type="button"
                        class="admin-edit-button"
                        data-id="${usuario.id}"
                    >
                        Editar
                    </button>

                    <button
                        type="button"
                        class="admin-delete-button"
                        data-id="${usuario.id}"
                    >
                        ${
                            usuario.activo
                                ? 'Dar de baja'
                                : 'Reactivar'
                        }
                    </button>

                </div>

            `;

            container.appendChild(user);

        });


        const editButtons =
            document.querySelectorAll(
                '.admin-edit-button'
            );

        editButtons.forEach(button => {

            button.addEventListener(
                'click',
                () => {

                    const userId =
                        button.dataset.id;

                    cargarUsuarioParaEditar(
                        userId
                    );

                }
            );

        });


        const deleteButtons =
            document.querySelectorAll(
                '.admin-delete-button'
            );

        deleteButtons.forEach(button => {

            button.onclick = () => {

                const userId =
                    button.dataset.id;

                gestionarEstadoUsuario(
                    userId
                );

            };

        });

    } catch (error) {

        console.error(
            'Error al cargar usuarios:',
            error
        );

        container.innerHTML = `
            <p>
                No se han podido cargar los usuarios.
            </p>
        `;

    }

}


async function cargarUsuarioParaEditar(id) {

    try {

        const usuarioId = Number(id);

        if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0) {
            throw new Error('ID de usuario no válido');
        }

        const token = localStorage.getItem('puntoDidotToken');

        const response = await fetch(
            `http://localhost:3000/api/usuarios/${usuarioId}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {

            throw new Error(
                'No se ha podido obtener el usuario'
            );

        }

        const usuario =
            await response.json();

        document.getElementById(
            'userId'
        ).value = usuario.id;

        document.getElementById(
            'userName'
        ).value = usuario.nombre;

        document.getElementById(
            'userSurname'
        ).value = usuario.apellidos;

        document.getElementById(
            'userEmail'
        ).value = usuario.email;

        document.getElementById(
            'userRole'
        ).value = usuario.rol;

        document.getElementById(
            'userFormContainer'
        ).hidden = false;

        document.getElementById(
            'userFormTitle'
        ).textContent = 'Editar usuario';

        document.getElementById(
            'userName'
        ).focus();

    } catch (error) {

        console.error(
            'Error al cargar el usuario:',
            error
        );

        alert(
            'No se ha podido cargar el usuario'
        );

    }

}


const userForm =
    document.getElementById('userForm');

userForm.addEventListener(
    'submit',
    guardarUsuario
);


async function guardarUsuario(event) {

    event.preventDefault();

    const formulario = event.currentTarget;
    const botonGuardar = formulario.querySelector('button[type="submit"]');

    if (botonGuardar) {
        botonGuardar.disabled = true;
    }

    const id =
        document.getElementById(
            'userId'
        ).value;

    const nombre =
        document.getElementById(
            'userName'
        ).value.trim();

    const apellidos =
        document.getElementById(
            'userSurname'
        ).value.trim();

    const email =
        document.getElementById(
            'userEmail'
        ).value.trim();

    const rol =
        document.getElementById(
            'userRole'
        ).value;

    try {

        const usuarioId = Number(id);

        if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0) {
            throw new Error('ID de usuario no válido');
        }

        const token = localStorage.getItem('puntoDidotToken');

        const response = await fetch(
            `http://localhost:3000/api/usuarios/${usuarioId}`,
            {
                method: 'PUT',

                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },

                body: JSON.stringify({
                    nombre,
                    apellidos,
                    email,
                    rol
                })
            }
        );

        const resultado =
            await response.json();

        if (!response.ok) {

            throw new Error(
                resultado.error ||
                'No se ha podido actualizar el usuario'
            );

        }

        alert(resultado.mensaje);

        userForm.reset();

        document.getElementById(
            'userId'
        ).value = '';

        document.getElementById(
            'userFormContainer'
        ).hidden = true;

        cargarUsuarios();

    } catch (error) {

        console.error(
            'Error al actualizar el usuario:',
            error
        );

        alert(
            error.message ||
            'No se ha podido actualizar el usuario'
        );

    } finally {

        if (botonGuardar) {
            botonGuardar.disabled = false;
        }

    }

}


async function gestionarEstadoUsuario(id) {

    try {

        const usuarioId = Number(id);

        if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0) {
            throw new Error('ID de usuario no válido');
        }

        const token = localStorage.getItem('puntoDidotToken');

        const response = await fetch(
            `http://localhost:3000/api/usuarios/${usuarioId}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {

            throw new Error(
                'No se ha podido obtener el usuario'
            );

        }

        const usuario =
            await response.json();

        const estaActivo =
            Number(usuario.activo) === 1;

        const confirmar = confirm(
            estaActivo
                ? '¿Quieres dar de baja este usuario?'
                : '¿Quieres reactivar este usuario?'
        );

        if (!confirmar) {
            return;
        }

        const url = estaActivo
            ? `http://localhost:3000/api/usuarios/${usuarioId}`
            : `http://localhost:3000/api/usuarios/${usuarioId}/reactivar`;

        const method = estaActivo
            ? 'DELETE'
            : 'PATCH';

        const estadoResponse =
            await fetch(url, {
                method,
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

        const resultado =
            await estadoResponse.json();

        if (!estadoResponse.ok) {

            throw new Error(
                resultado.error ||
                'No se ha podido cambiar el estado'
            );

        }

        alert(resultado.mensaje);

        cargarUsuarios();

    } catch (error) {

        console.error(
            'Error al cambiar el estado del usuario:',
            error
        );

        alert(
            error.message ||
            'No se ha podido cambiar el estado del usuario'
        );

    }

}