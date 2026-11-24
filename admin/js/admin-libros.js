document.addEventListener('DOMContentLoaded', () => {
    const adminBooks = document.getElementById('adminBooks');
    const editBookForm = document.getElementById('editBookForm');
    const newBookButton = document.getElementById('newBookButton');
    const newBookFormContainer = document.getElementById('newBookFormContainer');
    const newBookForm = document.getElementById('newBookForm');
    const cancelNewBook = document.getElementById('cancelNewBook');

    cargarLibros();
    cargarAutoresYCategorias();

    if (newBookButton && newBookForm && newBookFormContainer) {
        newBookButton.addEventListener('click', () => {
            newBookForm.reset();
            newBookFormContainer.hidden = false;
            document.getElementById('newTitle')?.focus();
        });
    }

    if (cancelNewBook && newBookForm && newBookFormContainer) {
        cancelNewBook.addEventListener('click', () => {
            newBookForm.reset();
            newBookFormContainer.hidden = true;
        });
    }

    if (editBookForm) {
        editBookForm.addEventListener('submit', actualizarLibro);
    }

    if (newBookForm) {
        newBookForm.addEventListener('submit', crearLibro);
    }
});


function obtenerToken() {
    return localStorage.getItem('puntoDidotToken') || '';
}


function crearElemento(tag, clase, texto) {
    const elemento = document.createElement(tag);

    if (clase) elemento.className = clase;
    if (texto !== undefined) elemento.textContent = texto;

    return elemento;
}


function obtenerUrlPortada(portada) {
    // Solo aceptar rutas de portada procedentes de nuestro backend.
    if (
        typeof portada !== 'string' ||
        !portada.startsWith('/uploads/portadas/')
    ) {
        return '';
    }

    return `http://localhost:3000${portada}`;
}


async function leerRespuesta(response) {
    try {
        return await response.json();
    } catch {
        return {};
    }
}


/* ==========================================================================
   LISTADO DE LIBROS
   ========================================================================== */

async function cargarLibros() {

    const container = document.getElementById('adminBooks');

    if (!container) return;

    try {

        const response = await fetch(
            'http://localhost:3000/api/libros/admin',
            {
                headers: {
                    Authorization: `Bearer ${obtenerToken()}`
                }
            }
        );

        const libros = await leerRespuesta(response);

        if (!response.ok) {
            throw new Error(
                libros.error || 'No se han podido obtener los libros'
            );
        }

        if (!Array.isArray(libros)) {
            throw new Error('La respuesta del servidor no es válida');
        }

        container.replaceChildren();

        if (libros.length === 0) {
            container.appendChild(
                crearElemento('p', 'admin-empty', 'No hay libros registrados.')
            );
            return;
        }

        libros.forEach(libro => {
            container.appendChild(crearTarjetaLibro(libro));
        });

    } catch (error) {

        console.error('Error al cargar los libros:', error);

        container.replaceChildren(
            crearElemento(
                'p',
                'admin-error',
                'No se han podido cargar los libros.'
            )
        );

    }

}


function crearTarjetaLibro(libro) {

    const book = crearElemento('article', 'admin-book-card');

    // Portada
    const coverContainer = crearElemento('div', 'admin-book-cover');
    const cover = document.createElement('img');

    cover.src = obtenerUrlPortada(libro.portada);
    cover.alt = `Portada de ${libro.titulo || 'libro'}`;
    cover.loading = 'lazy';

    coverContainer.appendChild(cover);

    // Información
    const info = crearElemento('div', 'admin-book-info');

    const category = crearElemento(
        'p',
        'admin-book-category',
        libro.categoria ?? ''
    );

    const status = crearElemento(
        'p',
        `admin-book-status ${Number(libro.activo) === 1 ? 'active' : 'inactive'}`,
        Number(libro.activo) === 1 ? 'Activo' : 'Dado de baja'
    );

    const title = crearElemento('h2', '', libro.titulo ?? '');

    const author = crearElemento(
        'p',
        'admin-book-author',
        libro.autor ?? ''
    );

    const description = crearElemento(
        'p',
        'admin-book-description',
        libro.descripcion ?? ''
    );

    const data = crearElemento('div', 'admin-book-data');

    data.appendChild(
        crearElemento('span', '', `ISBN: ${libro.isbn ?? ''}`)
    );

    const price = Number(libro.precio);

    data.appendChild(
        crearElemento(
            'span',
            '',
            `${Number.isFinite(price) ? price.toFixed(2) : '0.00'} €`
        )
    );

    data.appendChild(
        crearElemento('span', '', `Stock: ${libro.stock ?? 0}`)
    );

    // Acciones
    const actions = crearElemento('div', 'admin-book-actions');

    const editButton = crearElemento(
        'button',
        'admin-edit-button',
        'Editar'
    );

    editButton.type = 'button';
    editButton.dataset.id = libro.id;

    editButton.addEventListener('click', () => {
        cargarLibroParaEditar(libro.id);
    });

    const stateButton = crearElemento(
        'button',
        'admin-delete-button',
        Number(libro.activo) === 1 ? 'Dar de baja' : 'Reactivar'
    );

    stateButton.type = 'button';
    stateButton.dataset.id = libro.id;

    stateButton.addEventListener('click', () => {
        gestionarEstadoLibro(libro.id);
    });

    actions.appendChild(editButton);
    actions.appendChild(stateButton);

    info.appendChild(category);
    info.appendChild(status);
    info.appendChild(title);
    info.appendChild(author);
    info.appendChild(description);
    info.appendChild(data);
    info.appendChild(actions);

    book.appendChild(coverContainer);
    book.appendChild(info);

    return book;
}


/* ==========================================================================
   CARGAR LIBRO PARA EDITAR
   ========================================================================== */

async function cargarLibroParaEditar(bookId) {

    try {

        const response = await fetch(
            `http://localhost:3000/api/libros/${bookId}/admin`,
            {
                headers: {
                    Authorization: `Bearer ${obtenerToken()}`
                }
            }
        );

        const libro = await leerRespuesta(response);

        if (!response.ok) {
            throw new Error(
                libro.error || 'No se ha podido obtener el libro'
            );
        }

        const form = document.getElementById('adminEditForm');
        if (!form) return;

        form.hidden = false;

        document.getElementById('editBookId').value = libro.id;
        document.getElementById('editTitle').value = libro.titulo ?? '';
        document.getElementById('editIsbn').value = libro.isbn ?? '';
        document.getElementById('editDescription').value = libro.descripcion ?? '';
        document.getElementById('editPrice').value = libro.precio ?? '';
        document.getElementById('editStock').value = libro.stock ?? '';

        const editCoverPreview = document.getElementById('editCoverPreview');

        if (editCoverPreview) {
            editCoverPreview.src = obtenerUrlPortada(libro.portada);
            editCoverPreview.style.display = 'block';
        }

        const editCover = document.getElementById('editCover');
        if (editCover) editCover.value = '';

        const publicationDate = document.getElementById('editPublicationDate');

        if (publicationDate && libro.fecha_publicacion) {
            publicationDate.value = libro.fecha_publicacion.split('T')[0];
        }

        document.getElementById('editAuthor').value = libro.autor_id;
        document.getElementById('editCategory').value = libro.categoria_id;

        form.scrollIntoView({ behavior: 'smooth' });

    } catch (error) {

        console.error('Error al cargar el libro:', error);
        alert('No se ha podido cargar el libro para editarlo.');

    }

}


/* ==========================================================================
   OBTENER LIBRO
   ========================================================================== */

async function obtenerLibro(bookId) {

    try {

        const response = await fetch(
            `http://localhost:3000/api/libros/${bookId}/admin`,
            {
                headers: {
                    Authorization: `Bearer ${obtenerToken()}`
                }
            }
        );

        const libro = await leerRespuesta(response);

        if (!response.ok) {
            throw new Error(
                libro.error || 'No se ha podido obtener el libro'
            );
        }

        return libro;

    } catch (error) {

        console.error('Error al obtener el libro:', error);
        alert('No se ha podido obtener el libro.');

        return null;

    }

}


/* ==========================================================================
   DAR DE BAJA / REACTIVAR
   ========================================================================== */

async function gestionarEstadoLibro(bookId) {

    const libro = await obtenerLibro(bookId);

    if (!libro) return;

    const estaActivo = Number(libro.activo) === 1;

    const mensaje = estaActivo
        ? '¿Seguro que quieres dar de baja este libro?'
        : '¿Quieres reactivar este libro?';

    if (!confirm(mensaje)) return;

    try {

        const response = await fetch(
            estaActivo
                ? `http://localhost:3000/api/libros/${bookId}`
                : `http://localhost:3000/api/libros/${bookId}/reactivar`,
            {
                method: estaActivo ? 'DELETE' : 'PATCH',
                headers: {
                    Authorization: `Bearer ${obtenerToken()}`
                }
            }
        );

        const resultado = await leerRespuesta(response);

        if (!response.ok) {
            throw new Error(
                resultado.error || 'No se ha podido cambiar el estado del libro'
            );
        }

        alert(resultado.mensaje || 'Estado actualizado correctamente');

        cargarLibros();

    } catch (error) {

        console.error('Error al cambiar el estado del libro:', error);
        alert('No se ha podido cambiar el estado del libro.');

    }

}


/* ==========================================================================
   ACTUALIZAR LIBRO
   ========================================================================== */

async function actualizarLibro(event) {

    event.preventDefault();

    const form = event.currentTarget;
    const submitButton = form.querySelector('button[type="submit"]');

    if (submitButton) {
        submitButton.disabled = true;
    }

    const bookId = document.getElementById('editBookId').value;

    if (!/^\d+$/.test(bookId)) {
        alert('El identificador del libro no es válido.');

        if (submitButton) submitButton.disabled = false;
        return;
    }

    const datosLibro = new FormData();

    datosLibro.append('titulo', document.getElementById('editTitle').value.trim());
    datosLibro.append('isbn', document.getElementById('editIsbn').value.trim());
    datosLibro.append('descripcion', document.getElementById('editDescription').value.trim());
    datosLibro.append('precio', document.getElementById('editPrice').value);
    datosLibro.append('stock', document.getElementById('editStock').value);
    datosLibro.append('fecha_publicacion', document.getElementById('editPublicationDate').value);
    datosLibro.append('autor_id', document.getElementById('editAuthor').value);
    datosLibro.append('categoria_id', document.getElementById('editCategory').value);

    const nuevaPortada = document.getElementById('editCover')?.files[0];

    if (nuevaPortada) {
        datosLibro.append('portada', nuevaPortada);
    }

    try {

        const response = await fetch(
            `http://localhost:3000/api/libros/${bookId}`,
            {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${obtenerToken()}`
                },
                body: datosLibro
            }
        );

        const resultado = await leerRespuesta(response);

        if (!response.ok) {
            throw new Error(
                resultado.error || 'No se ha podido actualizar el libro'
            );
        }

        alert('Libro actualizado correctamente');

        document.getElementById('adminEditForm').hidden = true;

        cargarLibros();

    } catch (error) {

        console.error('Error al actualizar el libro:', error);
        alert(error.message || 'No se ha podido actualizar el libro.');

    } finally {

        if (submitButton) {
            submitButton.disabled = false;
        }

    }

}


/* ==========================================================================
   CREAR LIBRO
   ========================================================================== */

async function crearLibro(event) {

    event.preventDefault();

    const form = event.currentTarget;
    const submitButton = form.querySelector('button[type="submit"]');

    if (submitButton) {
        submitButton.disabled = true;
    }

    const datosLibro = new FormData();

    datosLibro.append('titulo', document.getElementById('newTitle').value.trim());
    datosLibro.append('isbn', document.getElementById('newIsbn').value.trim());
    datosLibro.append('descripcion', document.getElementById('newDescription').value.trim());
    datosLibro.append('precio', document.getElementById('newPrice').value);
    datosLibro.append('stock', document.getElementById('newStock').value);
    datosLibro.append('fecha_publicacion', document.getElementById('newPublicationDate').value);
    datosLibro.append('autor_id', document.getElementById('newAuthor').value);
    datosLibro.append('categoria_id', document.getElementById('newCategory').value);

    const portada = document.getElementById('newCover')?.files[0];

    if (portada) {
        datosLibro.append('portada', portada);
    }

    try {

        const response = await fetch(
            'http://localhost:3000/api/libros',
            {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${obtenerToken()}`
                },
                body: datosLibro
            }
        );

        const resultado = await leerRespuesta(response);

        if (!response.ok) {
            throw new Error(
                resultado.error || 'No se ha podido crear el libro'
            );
        }

        alert('Libro creado correctamente');

        form.reset();

        const container = document.getElementById('newBookFormContainer');
        if (container) container.hidden = true;

        cargarLibros();

    } catch (error) {

        console.error('Error al crear el libro:', error);
        alert(error.message || 'No se ha podido crear el libro.');

    } finally {

        if (submitButton) {
            submitButton.disabled = false;
        }

    }

}


/* ==========================================================================
   AUTORES Y CATEGORÍAS
   ========================================================================== */

async function cargarAutoresYCategorias() {

    try {

        const [autoresResponse, categoriasResponse] = await Promise.all([
            fetch('http://localhost:3000/api/autores'),
            fetch('http://localhost:3000/api/categorias')
        ]);

        if (!autoresResponse.ok || !categoriasResponse.ok) {
            throw new Error('No se han podido obtener autores o categorías');
        }

        const autores = await autoresResponse.json();
        const categorias = await categoriasResponse.json();

        const authorSelect = document.getElementById('editAuthor');
        const categorySelect = document.getElementById('editCategory');
        const newAuthorSelect = document.getElementById('newAuthor');
        const newCategorySelect = document.getElementById('newCategory');

        if (!Array.isArray(autores) || !Array.isArray(categorias)) {
            throw new Error('La respuesta de autores o categorías no es válida');
        }

        if (authorSelect) authorSelect.replaceChildren();
        if (categorySelect) categorySelect.replaceChildren();
        if (newAuthorSelect) newAuthorSelect.replaceChildren();
        if (newCategorySelect) newCategorySelect.replaceChildren();

        autores.forEach(autor => {

            const label = `${autor.nombre} ${autor.apellidos}`;

            if (authorSelect) {
                const option = document.createElement('option');
                option.value = autor.id;
                option.textContent = label;
                authorSelect.appendChild(option);
            }

            if (newAuthorSelect) {
                const option = document.createElement('option');
                option.value = autor.id;
                option.textContent = label;
                newAuthorSelect.appendChild(option);
            }

        });

        categorias.forEach(categoria => {

            if (categorySelect) {
                const option = document.createElement('option');
                option.value = categoria.id;
                option.textContent = categoria.nombre;
                categorySelect.appendChild(option);
            }

            if (newCategorySelect) {
                const option = document.createElement('option');
                option.value = categoria.id;
                option.textContent = categoria.nombre;
                newCategorySelect.appendChild(option);
            }

        });

    } catch (error) {

        console.error('Error al cargar autores y categorías:', error);

    }

    // Botón cancelar edición
    document.getElementById('cancelEdit').addEventListener('click', () => {
        document.getElementById('adminEditForm').hidden = true;
        document.getElementById('editBookForm').reset();
        document.getElementById('editCoverPreview').style.display = 'none';
    });

}