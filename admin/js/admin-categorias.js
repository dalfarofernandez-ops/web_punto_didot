document.addEventListener('DOMContentLoaded', () => {
    cargarCategorias();
});


function escaparHTML(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, caracter => {
        const entidades = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        };

        return entidades[caracter];
    });
}


async function cargarCategorias() {

    const container = document.getElementById('adminCategories');

    try {

        const token = localStorage.getItem('puntoDidotToken');

        const response = await fetch(
            'http://localhost:3000/api/categorias/admin',
            {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {
            throw new Error('No se han podido obtener las categorías');
        }

        const categorias = await response.json();

        if (categorias.length === 0) {
            container.innerHTML = '<p>No hay categorías registradas.</p>';
            return;
        }

        container.innerHTML = '';

        categorias.forEach(categoria => {

            const category = document.createElement('article');

            category.classList.add('admin-author-card');

            const activa = Number(categoria.activo) === 1;

            category.innerHTML = `
                <div class="admin-author-main">

                    <div class="admin-author-heading">

                        <p class="admin-author-category">
                            Categoría
                        </p>

                        <p class="admin-book-status ${activa ? 'active' : 'inactive'}">
                            ${activa ? 'Activa' : 'Dada de baja'}
                        </p>

                    </div>

                    <h2 class="admin-author-name">
                        ${escaparHTML(categoria.nombre)}
                    </h2>

                    <p class="admin-author-biography">
                        ${escaparHTML(categoria.descripcion || 'Sin descripción disponible.')}
                    </p>

                    <div class="admin-author-data">

                        <span>
                            ID: ${escaparHTML(categoria.id)}
                        </span>

                    </div>

                </div>

                <div class="admin-author-actions">

                    <button
                        type="button"
                        class="admin-edit-button"
                        data-id="${escaparHTML(categoria.id)}"
                    >
                        Editar
                    </button>

                    <button
                        type="button"
                        class="admin-delete-button"
                        data-id="${escaparHTML(categoria.id)}"
                    >
                        ${activa ? 'Dar de baja' : 'Reactivar'}
                    </button>

                </div>
            `;

            container.appendChild(category);

        });


        // Registrar eventos una sola vez, fuera del bucle
        container.querySelectorAll('.admin-edit-button').forEach(button => {

            button.addEventListener('click', () => {
                cargarCategoriaParaEditar(button.dataset.id);
            });

        });


        container.querySelectorAll('.admin-delete-button').forEach(button => {

            button.addEventListener('click', () => {
                gestionarEstadoCategoria(button.dataset.id);
            });

        });


    } catch (error) {

        console.error('Error al cargar categorías:', error);

        container.innerHTML = `
            <p>No se han podido cargar las categorías.</p>
        `;

    }
}


// Cargar categoría para editar desde el listado de administración
async function cargarCategoriaParaEditar(id) {

    try {

        const token = localStorage.getItem('puntoDidotToken');

        const response = await fetch(
            'http://localhost:3000/api/categorias/admin',
            {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {
            throw new Error('No se ha podido obtener el listado de categorías');
        }

        const categorias = await response.json();

        const categoria = categorias.find(
            c => Number(c.id) === Number(id)
        );

        if (!categoria) {
            throw new Error('Categoría no encontrada');
        }

        document.getElementById('categoryId').value = categoria.id;
        document.getElementById('categoryName').value = categoria.nombre;
        document.getElementById('categoryDescription').value =
            categoria.descripcion || '';

        categoryFormTitle.textContent = 'Editar categoría';
        categoryFormContainer.hidden = false;

        document.getElementById('categoryName').focus();

    } catch (error) {

        console.error('Error al cargar la categoría:', error);

        alert(error.message || 'No se ha podido cargar la categoría');

    }
}


const newCategoryButton = document.getElementById('newCategoryButton');
const cancelCategoryButton = document.getElementById('cancelCategoryButton');
const categoryFormContainer = document.getElementById('categoryFormContainer');
const categoryFormTitle = document.getElementById('categoryFormTitle');
const categoryForm = document.getElementById('categoryForm');


newCategoryButton.addEventListener('click', () => {

    categoryForm.reset();

    document.getElementById('categoryId').value = '';

    categoryFormTitle.textContent = 'Nueva categoría';

    categoryFormContainer.hidden = false;

    document.getElementById('categoryName').focus();

});


cancelCategoryButton.addEventListener('click', () => {

    categoryForm.reset();

    document.getElementById('categoryId').value = '';

    categoryFormContainer.hidden = true;

});


categoryForm.addEventListener('submit', guardarCategoria);


// Crear categoría
async function crearCategoria(event) {

    event.preventDefault();

    const nombre = document.getElementById('categoryName').value.trim();
    const descripcion = document.getElementById('categoryDescription').value.trim();
    const token = localStorage.getItem('puntoDidotToken');

    try {

        const response = await fetch(
            'http://localhost:3000/api/categorias',
            {
                method: 'POST',

                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },

                body: JSON.stringify({
                    nombre,
                    descripcion
                })
            }
        );

        const resultado = await response.json();

        if (!response.ok) {
            throw new Error(
                resultado.error || 'No se ha podido crear la categoría'
            );
        }

        alert(resultado.mensaje);

        categoryForm.reset();

        document.getElementById('categoryId').value = '';

        categoryFormContainer.hidden = true;

        await cargarCategorias();

    } catch (error) {

        console.error('Error al crear la categoría:', error);

        alert(error.message || 'No se ha podido crear la categoría');

    }

}


// Guardar categoría (crear o editar)
async function guardarCategoria(event) {

    event.preventDefault();

    const id = document.getElementById('categoryId').value;

    if (!id) {
        crearCategoria(event);
        return;
    }

    const nombre = document.getElementById('categoryName').value.trim();
    const descripcion = document.getElementById('categoryDescription').value.trim();
    const token = localStorage.getItem('puntoDidotToken');

    try {

        const response = await fetch(
            `http://localhost:3000/api/categorias/${id}`,
            {
                method: 'PUT',

                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },

                body: JSON.stringify({
                    nombre,
                    descripcion
                })
            }
        );

        const resultado = await response.json();

        if (!response.ok) {
            throw new Error(
                resultado.error || 'No se ha podido actualizar la categoría'
            );
        }

        alert(resultado.mensaje);

        categoryForm.reset();

        document.getElementById('categoryId').value = '';

        categoryFormContainer.hidden = true;

        await cargarCategorias();

    } catch (error) {

        console.error('Error al actualizar la categoría:', error);

        alert(error.message || 'No se ha podido actualizar la categoría');

    }

}


// Dar de baja o reactivar categoría
async function gestionarEstadoCategoria(id) {

    const token = localStorage.getItem('puntoDidotToken');

    try {

        // Consultar desde el listado de administración,
        // que incluye categorías activas e inactivas
        const response = await fetch(
            'http://localhost:3000/api/categorias/admin',
            {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {
            throw new Error('No se ha podido obtener el listado de categorías');
        }

        const categorias = await response.json();

        const categoria = categorias.find(
            c => Number(c.id) === Number(id)
        );

        if (!categoria) {
            throw new Error('Categoría no encontrada');
        }

        const estaActiva = Number(categoria.activo) === 1;

        const confirmar = confirm(
            estaActiva
                ? '¿Quieres dar de baja esta categoría?'
                : '¿Quieres reactivar esta categoría?'
        );

        if (!confirmar) {
            return;
        }

        const url = estaActiva
            ? `http://localhost:3000/api/categorias/${id}`
            : `http://localhost:3000/api/categorias/${id}/reactivar`;

        const method = estaActiva ? 'DELETE' : 'PATCH';

        const estadoResponse = await fetch(
            url,
            {
                method,
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            }
        );

        const resultado = await estadoResponse.json();

        if (!estadoResponse.ok) {
            throw new Error(
                resultado.error || 'No se ha podido cambiar el estado'
            );
        }

        alert(resultado.mensaje);

        await cargarCategorias();

    } catch (error) {

        console.error('Error al cambiar el estado de la categoría:', error);

        alert(error.message || 'No se ha podido cambiar el estado de la categoría');

    }

}