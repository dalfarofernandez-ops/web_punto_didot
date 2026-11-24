export async function initCatalog() {
    try {
        const response = await fetch('http://localhost:3000/api/libros');

        if (!response.ok) {
            throw new Error('No se han podido obtener los libros');
        }

        const libros = await response.json();

        renderBooks(libros);

    } catch (error) {
        console.error('Error al cargar el catálogo:', error);
    }
}


// Crear elemento HTML de forma segura
function crearElemento(tag, clase, texto = null) {
    const elemento = document.createElement(tag);

    if (clase) {
        elemento.className = clase;
    }

    if (texto !== null) {
        elemento.textContent = texto;
    }

    return elemento;
}


function renderBooks(libros) {

    const catalogGrid = document.getElementById('catalogGrid');

    if (!catalogGrid) {
        console.error('No se ha encontrado el contenedor del catálogo');
        return;
    }

    catalogGrid.innerHTML = '';

    const filterPills = document.querySelectorAll(
        '.filters-section .filter-pill'
    );

    libros.forEach(libro => {

        const card = document.createElement('article');
        card.classList.add('book-card');

        // Categoría para el filtrado
        card.dataset.category = libro.categoria ?? '';

        // Portada
        const coverContainer = crearElemento('div', 'book-cover');

        const coverImage = document.createElement('img');

        // Codificamos el nombre de archivo para evitar caracteres problemáticos
        const nombrePortada = String(libro.portada ?? '');

        coverImage.src = `http://localhost:3000${nombrePortada}`;
        coverImage.alt = `Portada de ${libro.titulo ?? 'libro'}`;
        coverImage.loading = 'lazy';
        coverImage.onerror = () => {
            coverImage.alt = 'Portada no disponible';
        };

        coverContainer.appendChild(coverImage);

        // Información del libro
        const bookInfo = crearElemento('div', 'book-info');

        const title = crearElemento('h3', null, libro.titulo ?? '');

        const author = crearElemento(
            'p',
            'book-author',
            libro.autor ?? ''
        );

        const category = crearElemento(
            'span',
            'book-tag',
            libro.categoria ?? ''
        );

        const description = crearElemento(
            'p',
            'book-description',
            libro.descripcion ?? ''
        );

        const price = crearElemento(
            'p',
            'book-price',
            `${libro.precio ?? 0} €`
        );

        const stock = crearElemento(
            'p',
            'book-stock',
            Number(libro.stock) > 0
                ? `En stock (${libro.stock} unidades)`
                : 'Agotado'
        );

        // Enlace al detalle del libro
        const bookButton = crearElemento(
            'a',
            'book-button',
            'Ver libro'
        );

        const parametros = new URLSearchParams();
        parametros.set('id', libro.id);

        bookButton.href = `detalle-libro.html?${parametros.toString()}`;

        // Construimos el DOM sin insertar datos mediante innerHTML
        bookInfo.append(
            title,
            author,
            category,
            description,
            price,
            stock,
            bookButton
        );

        card.append(coverContainer, bookInfo);

        catalogGrid.appendChild(card);
    });


    // Filtros por categoría
    filterPills.forEach(pill => {

        pill.addEventListener('click', () => {

            filterPills.forEach(item => {
                item.classList.remove('active');
                item.setAttribute('aria-pressed', 'false');
            });

            pill.classList.add('active');
            pill.setAttribute('aria-pressed', 'true');

            const selectedCategory = pill.textContent.trim();

            const bookCards = catalogGrid.querySelectorAll('.book-card');

            bookCards.forEach(card => {

                if (
                    selectedCategory === 'Todos' ||
                    card.dataset.category === selectedCategory
                ) {
                    card.hidden = false;
                } else {
                    card.hidden = true;
                }

            });

        });

    });

}