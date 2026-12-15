import {
    addToCart,
    usuarioClienteAutenticado
} from './cart.js';

document.addEventListener('DOMContentLoaded', () => {

    const params = new URLSearchParams(window.location.search);
    const libroId = params.get('id');

    if (!libroId) {
        console.error('No se ha indicado ningún libro.');
        return;
    }

    cargarLibro(libroId);

});


async function cargarLibro(id) {

    try {

        const response = await fetch(
            `http://localhost:3000/api/libros/${id}`
        );

        if (!response.ok) {
            throw new Error('No se ha podido obtener el libro');
        }

        const libro = await response.json();

        document.getElementById('bookCover').src =
            `http://localhost:3000${libro.portada}`;

        document.getElementById('bookCover').alt =
            `Portada de ${libro.titulo}`;

        document.getElementById('bookCategory').textContent =
            libro.categoria;

        document.getElementById('bookTitle').textContent =
            libro.titulo;

        document.getElementById('bookAuthor').textContent =
            libro.autor;

        document.getElementById('bookDescription').textContent =
            libro.descripcion;

        document.getElementById('bookIsbn').textContent =
            `ISBN: ${libro.isbn}`;

        document.getElementById('bookIsbnEbook').textContent =
            libro.isbn_ebook
                ? `ISBN e-book: ${libro.isbn_ebook}`
                : 'ISBN e-book: No disponible';

        document.getElementById('bookPages').textContent =
            Number.isSafeInteger(Number(libro.paginas)) && Number(libro.paginas) > 0
                ? `Páginas: ${libro.paginas}`
                : 'Páginas: No disponibles';

        document.getElementById('bookPrice').textContent =
            `${libro.precio} €`;

        document.getElementById('bookStock').textContent =
            libro.stock > 0
                ? `En stock (${libro.stock} unidades)`
                : 'Agotado';
        
        const addButton = document.getElementById('addToCart');

        if (!usuarioClienteAutenticado()) {
            addButton.textContent = 'Iniciar sesión para comprar';
            addButton.setAttribute(
                'aria-label',
                'Iniciar sesión para comprar este libro'
            );
        }

        addButton.addEventListener('click', () => {

            if (!usuarioClienteAutenticado()) {
                window.location.href = 'login.html';
                return;
            }

            if (libro.stock <= 0) {
                return;
            }

            const añadido = addToCart(libro);

            if (!añadido) {
                window.location.href = 'login.html';
                return;
            }

            const goToCart =
                document.getElementById('goToCart');

            goToCart.hidden = false;

            addButton.textContent =
                'Añadido al carrito';

        });

    } catch (error) {

        console.error('Error al cargar el libro:', error);

    }

}
