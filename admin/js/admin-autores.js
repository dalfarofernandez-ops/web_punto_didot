document.addEventListener('DOMContentLoaded', () => {
    cargarAutores();
});


async function cargarAutores() {

    const container = document.getElementById('adminAuthors');

    try {

        const response = await fetch(
            'http://localhost:3000/api/autores/admin',
            {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('puntoDidotToken')}`
                }
            }
        );

        if (!response.ok) {
            throw new Error('No se han podido obtener los autores');
        }

        const autores = await response.json();

        if (autores.length === 0) {
            container.innerHTML = '<p>No hay autores registrados.</p>';
            return;
        }

        container.innerHTML = '';

        autores.forEach(autor => {

            const author = document.createElement('article');

            author.classList.add('admin-author-card');

            author.innerHTML = `
                <div class="admin-author-main">

                    <div class="admin-author-heading">

                        <p class="admin-author-category">
                            Autor
                        </p>

                        <p class="admin-book-status ${Number(autor.activo) === 1 ? 'active' : 'inactive'}">
                            ${Number(autor.activo) === 1 ? 'Activo' : 'Dado de baja'}
                        </p>

                    </div>

                    <h2 class="admin-author-name">
                        ${autor.nombre} ${autor.apellidos}
                    </h2>

                    <p class="admin-author-biography">
                        ${autor.biografia || 'Sin biografía disponible.'}
                    </p>

                    <div class="admin-author-data">

                        <span>
                            ID: ${autor.id}
                        </span>

                        <span>
                            Registrado:
                            ${new Date(autor.fecha_registro).toLocaleDateString('es-ES')}
                        </span>

                    </div>

                </div>

                <div class="admin-author-actions">

                    <button
                        type="button"
                        class="admin-edit-button"
                        data-id="${autor.id}"
                    >
                        Editar
                    </button>

                    <button
                        type="button"
                        class="admin-delete-button"
                        data-id="${autor.id}"
                    >
                        ${Number(autor.activo) === 1 ? 'Dar de baja' : 'Reactivar'}
                    </button>

                </div>
            `;

            container.appendChild(author);
        });

        const editButtons = document.querySelectorAll('.admin-edit-button');

        editButtons.forEach(button => {

            button.addEventListener('click', () => {

                const authorId = button.dataset.id;

                cargarAutorParaEditar(authorId);

            });

        });

        const deleteButtons = document.querySelectorAll('.admin-delete-button');

        deleteButtons.forEach(button => {

            button.addEventListener('click', () => {

                const authorId = button.dataset.id;

                gestionarEstadoAutor(authorId);

            });

        });

    } catch (error) {

        console.error('Error al cargar autores:', error);

        container.innerHTML = `
            <p>No se han podido cargar los autores.</p>
        `;
    }
}


async function cargarAutorParaEditar(id) {

    try {

        const response = await fetch(
            `http://localhost:3000/api/autores/${id}`,
            {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('puntoDidotToken')}`
                }
            }
        );

        if (!response.ok) {
            throw new Error('No se ha podido obtener el autor');
        }

        const autor = await response.json();

        document.getElementById('authorId').value = autor.id;
        document.getElementById('authorName').value = autor.nombre;
        document.getElementById('authorSurname').value = autor.apellidos;
        document.getElementById('authorBiography').value =
            autor.biografia || '';

        authorFormTitle.textContent = 'Editar autor';
        authorFormContainer.hidden = false;

        document.getElementById('authorName').focus();

    } catch (error) {

        console.error('Error al cargar el autor:', error);

        alert('No se ha podido cargar el autor');

    }
}


const newAuthorButton = document.getElementById('newAuthorButton');
const cancelAuthorButton = document.getElementById('cancelAuthorButton');
const authorFormContainer = document.getElementById('authorFormContainer');
const authorFormTitle = document.getElementById('authorFormTitle');
const authorForm = document.getElementById('authorForm');


newAuthorButton.addEventListener('click', () => {

    authorForm.reset();

    document.getElementById('authorId').value = '';

    authorFormTitle.textContent = 'Nuevo autor';

    authorFormContainer.hidden = false;

    document.getElementById('authorName').focus();

});


cancelAuthorButton.addEventListener('click', () => {

    authorForm.reset();

    document.getElementById('authorId').value = '';

    authorFormContainer.hidden = true;

});


authorForm.addEventListener('submit', guardarAutor);


async function crearAutor(event) {

    event.preventDefault();

    const nombre = document.getElementById('authorName').value.trim();
    const apellidos = document.getElementById('authorSurname').value.trim();
    const biografia = document.getElementById('authorBiography').value.trim();

    try {

        const response = await fetch(
            'http://localhost:3000/api/autores',
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('puntoDidotToken')}`
                },
                body: JSON.stringify({
                    nombre,
                    apellidos,
                    biografia
                })
            }
        );

        const resultado = await response.json();

        if (!response.ok) {
            throw new Error(
                resultado.error || 'No se ha podido crear el autor'
            );
        }

        alert(resultado.mensaje);

        authorForm.reset();

        document.getElementById('authorId').value = '';

        authorFormContainer.hidden = true;

        cargarAutores();

    } catch (error) {

        console.error('Error al crear el autor:', error);

        alert(error.message || 'No se ha podido crear el autor');

    }
}


async function guardarAutor(event) {

    event.preventDefault();

    const id = document.getElementById('authorId').value;

    if (!id) {
        crearAutor(event);
        return;
    }

    const nombre = document.getElementById('authorName').value.trim();
    const apellidos = document.getElementById('authorSurname').value.trim();
    const biografia = document.getElementById('authorBiography').value.trim();

    try {

        const response = await fetch(
            `http://localhost:3000/api/autores/${id}`,
            {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('puntoDidotToken')}`
                },
                body: JSON.stringify({
                    nombre,
                    apellidos,
                    biografia
                })
            }
        );

        const resultado = await response.json();

        if (!response.ok) {
            throw new Error(
                resultado.error || 'No se ha podido actualizar el autor'
            );
        }

        alert(resultado.mensaje);

        authorForm.reset();

        document.getElementById('authorId').value = '';

        authorFormContainer.hidden = true;

        cargarAutores();

    } catch (error) {

        console.error('Error al actualizar el autor:', error);

        alert(error.message || 'No se ha podido actualizar el autor');

    }
}


async function gestionarEstadoAutor(id) {

    const token = localStorage.getItem('puntoDidotToken');

    try {

        // Consultar autores desde la ruta de administración,
        // que incluye tanto activos como inactivos
        const response = await fetch(
            'http://localhost:3000/api/autores/admin',
            {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {
            throw new Error('No se ha podido obtener el listado de autores');
        }

        const autores = await response.json();

        const autor = autores.find(a => Number(a.id) === Number(id));

        if (!autor) {
            throw new Error('Autor no encontrado');
        }

        const estaActivo = Number(autor.activo) === 1;

        const confirmar = confirm(
            estaActivo
                ? '¿Quieres dar de baja este autor?'
                : '¿Quieres reactivar este autor?'
        );

        if (!confirmar) {
            return;
        }

        const url = estaActivo
            ? `http://localhost:3000/api/autores/${id}`
            : `http://localhost:3000/api/autores/${id}/reactivar`;

        const method = estaActivo ? 'DELETE' : 'PATCH';

        const estadoResponse = await fetch(url, {
            method,
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const resultado = await estadoResponse.json();

        if (!estadoResponse.ok) {
            throw new Error(
                resultado.error || 'No se ha podido cambiar el estado'
            );
        }

        alert(resultado.mensaje);

        await cargarAutores();

    } catch (error) {

        console.error('Error al cambiar el estado del autor:', error);

        alert(error.message || 'No se ha podido cambiar el estado del autor');

    }
}