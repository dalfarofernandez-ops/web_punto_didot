/* ==========================================================================
   CATÁLOGO DE LIBROS
   Página: libreria.html
   ========================================================================== */


const LIBROS_POR_PAGINA = 12;

export async function initCatalog() {

    const catalogGrid = document.getElementById('catalogGrid');

    // Ejecutar únicamente en la página del catálogo
    if (!catalogGrid) {
        return;
    }

    try {

        const response = await fetch(
            'http://localhost:3000/api/libros'
        );

        if (!response.ok) {
            throw new Error('No se han podido obtener los libros');
        }

        const libros = await response.json();

        renderBooks(libros);

        actualizarEstadisticas(libros);

    } catch (error) {

        console.error('Error al cargar el catálogo:', error);

        const mensaje = crearElemento(
            'p',
            'catalog-error',
            'No se ha podido cargar el catálogo. Inténtalo de nuevo más tarde.'
        );

        catalogGrid.replaceChildren(mensaje);

    }

}


/* ==========================================================
   CREAR ELEMENTOS HTML DE FORMA SEGURA
   ========================================================== */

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


/* ==========================================================
   FORMATEAR PRECIO
   ========================================================== */

function formatearPrecio(precio) {

    return new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency: 'EUR'
    }).format(Number(precio ?? 0));

}


/* ==========================================================
   RENDERIZAR LIBROS
   ========================================================== */

function renderBooks(libros) {

    const catalogGrid = document.getElementById('catalogGrid');

    if (!catalogGrid) {
        return;
    }

    catalogGrid.replaceChildren();

    const filterPills = document.querySelectorAll(
        '.filters-section .filter-pill'
    );


    libros.forEach(libro => {

        /* ==================================================
           TARJETA
           ================================================== */

        const card = crearElemento('article', 'book-card');

        // Datos para el filtrado y la búsqueda
        card.dataset.category = libro.categoria ?? '';
        card.dataset.title = libro.titulo ?? '';
        card.dataset.author = libro.autor ?? '';


        /* ==================================================
           PORTADA
           ================================================== */

        const coverContainer = crearElemento(
            'div',
            'book-cover'
        );

        const coverImage = document.createElement('img');

        const nombrePortada = String(libro.portada ?? '');

        coverImage.src = `http://localhost:3000${nombrePortada}`;

        coverImage.alt = `Portada de ${libro.titulo ?? 'libro'}`;

        coverImage.loading = 'lazy';
        coverImage.decoding = 'async';

        coverImage.onerror = () => {
            coverImage.alt = 'Portada no disponible';
        };

        coverContainer.appendChild(coverImage);


        /* ==================================================
           INFORMACIÓN DEL LIBRO
           ================================================== */

        const bookInfo = crearElemento(
            'div',
            'book-info'
        );

        const title = crearElemento(
            'h3',
            null,
            libro.titulo ?? ''
        );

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

        const metadata = crearElemento(
            'div',
            'book-metadata'
        );

        if (libro.isbn_ebook) {
            metadata.appendChild(
                crearElemento(
                    'span',
                    '',
                    `ISBN e-book: ${libro.isbn_ebook}`
                )
            );
        }

        if (Number.isSafeInteger(Number(libro.paginas)) && Number(libro.paginas) > 0) {
            metadata.appendChild(
                crearElemento(
                    'span',
                    '',
                    `Páginas: ${libro.paginas}`
                )
            );
        }


        /* ==================================================
           PRECIO Y DISPONIBILIDAD
           ================================================== */

        const purchaseContainer = crearElemento(
            'div',
            'book-purchase'
        );

        const price = crearElemento(
            'p',
            'book-price',
            formatearPrecio(libro.precio)
        );

        const unidades = Number(libro.stock ?? 0);

        const disponible = unidades > 0;

        const stock = crearElemento(
            'p',
            disponible
                ? 'book-stock in-stock'
                : 'book-stock out-of-stock',
            disponible
                ? `En stock (${unidades} ${unidades === 1 ? 'unidad' : 'unidades'})`
                : 'Agotado'
        );


        /* ==================================================
           ENLACE AL DETALLE DEL LIBRO
           ================================================== */

        const bookButton = crearElemento(
            'a',
            'book-button',
            'Ver libro'
        );

        const parametros = new URLSearchParams();

        parametros.set('id', libro.id);

        bookButton.href =
            `detalle-libro.html?${parametros.toString()}`;

        bookButton.setAttribute(
            'aria-label',
            `Ver libro: ${libro.titulo ?? 'Detalle del libro'}`
        );

        const arrow = crearElemento(
            'span',
            'book-button-arrow',
            '→'
        );

        arrow.setAttribute('aria-hidden', 'true');

        bookButton.appendChild(arrow);


        /* ==================================================
           CONSTRUCCIÓN DEL DOM
           ================================================== */

        purchaseContainer.append(
            price,
            stock,
            bookButton
        );

        bookInfo.append(
            title,
            author,
            category,
            description,
            metadata,
            purchaseContainer
        );

        card.append(
            coverContainer,
            bookInfo
        );

        catalogGrid.appendChild(card);

    });


    /* ======================================================
       BUSCADOR Y FILTROS DEL CATÁLOGO
       ====================================================== */

    const searchInput =
        document.getElementById('catalogSearch');

    const clearSearchButton =
        document.getElementById('clearCatalogSearch');

    const resultsCounter =
        document.getElementById('catalogResults');

    const emptyMessage =
        document.getElementById('catalogEmpty');

    const resetFiltersButton =
        document.getElementById('resetCatalogFilters');

    const pagination =
        document.getElementById('catalogPagination');

    const previousPageButton =
        document.getElementById('previousCatalogPage');

    const nextPageButton =
        document.getElementById('nextCatalogPage');

    const pageInfo =
        document.getElementById('catalogPageInfo');


    const activePill = document.querySelector(
        '.filters-section .filter-pill.active'
    );

    let selectedCategory =
        activePill?.textContent.trim() ?? 'Todos';

    let paginaActual = 1;
    let totalLibrosFiltrados = 0;


    /* ======================================================
       NORMALIZAR TEXTO
       Ignorar mayúsculas y tildes
       ====================================================== */

    function normalizarTexto(texto) {

        return String(texto ?? '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .trim();

    }


    /* ======================================================
       APLICAR BÚSQUEDA Y FILTROS
       ====================================================== */

    function actualizarCatalogo() {

        const searchValue = normalizarTexto(
            searchInput?.value ?? ''
        );

        const searchWords = searchValue
            .split(/\s+/)
            .filter(Boolean);

        const bookCards = catalogGrid.querySelectorAll(
            '.book-card'
        );

        const librosCoincidentes = [];


        bookCards.forEach(card => {

            const title = normalizarTexto(
                card.dataset.title
            );

            const author = normalizarTexto(
                card.dataset.author
            );

            const category = normalizarTexto(
                card.dataset.category
            );


            // Comprobar categoría

            const matchesCategory =
                selectedCategory === 'Todos' ||
                category === normalizarTexto(
                    selectedCategory
                );


            // Comprobar título y autor

            const searchableText = `${title} ${author}`;

            const matchesSearch = searchWords.every(
                word => searchableText.includes(word)
            );


            // Combinar ambos filtros

            const shouldShow =
                matchesCategory && matchesSearch;

            if (shouldShow) {
                librosCoincidentes.push(card);
            }

        });

        const totalLibros = librosCoincidentes.length;
        totalLibrosFiltrados = totalLibros;
        const totalPaginas = Math.max(
            1,
            Math.ceil(totalLibros / LIBROS_POR_PAGINA)
        );

        paginaActual = Math.min(paginaActual, totalPaginas);

        const inicio =
            (paginaActual - 1) * LIBROS_POR_PAGINA;

        const librosVisibles = new Set(
            librosCoincidentes.slice(
                inicio,
                inicio + LIBROS_POR_PAGINA
            )
        );

        bookCards.forEach(card => {
            card.hidden = !librosVisibles.has(card);
        });


        /* ==================================================
           CONTADOR DE RESULTADOS
           ================================================== */

        if (resultsCounter) {

            resultsCounter.textContent = totalLibros === 0
                ? '0 libros encontrados'
                : `Mostrando ${inicio + 1}–${Math.min(
                    inicio + LIBROS_POR_PAGINA,
                    totalLibros
                )} de ${totalLibros} libros`;

        }


        /* ==================================================
           MENSAJE SIN RESULTADOS
           ================================================== */

        if (emptyMessage) {

            emptyMessage.hidden = totalLibros !== 0;

        }


        /* ==================================================
           BOTÓN LIMPIAR BÚSQUEDA
           ================================================== */

        if (clearSearchButton) {

            clearSearchButton.hidden =
                !(searchInput?.value ?? '').length;

        }

        if (pagination && pageInfo && previousPageButton && nextPageButton) {
            pagination.hidden = totalLibros <= LIBROS_POR_PAGINA;
            pageInfo.textContent = `Página ${paginaActual} de ${totalPaginas}`;
            previousPageButton.disabled = paginaActual <= 1;
            nextPageButton.disabled = paginaActual >= totalPaginas;
        }

    }


    /* ======================================================
       FILTROS POR CATEGORÍA
       ====================================================== */

    filterPills.forEach(pill => {

        pill.setAttribute(
            'aria-pressed',
            String(pill.classList.contains('active'))
        );

        pill.addEventListener('click', () => {

            filterPills.forEach(item => {

                item.classList.remove('active');

                item.setAttribute(
                    'aria-pressed',
                    'false'
                );

            });


            pill.classList.add('active');

            pill.setAttribute(
                'aria-pressed',
                'true'
            );


            selectedCategory = pill.textContent.trim();
            paginaActual = 1;

            actualizarCatalogo();

        });

    });


    /* ======================================================
       BÚSQUEDA EN TIEMPO REAL
       ====================================================== */

    if (searchInput) {

        searchInput.addEventListener('input', () => {
            paginaActual = 1;
            actualizarCatalogo();
        });

    }


    /* ======================================================
       LIMPIAR BÚSQUEDA
       ====================================================== */

    if (clearSearchButton && searchInput) {

        clearSearchButton.addEventListener('click', () => {

            searchInput.value = '';
            paginaActual = 1;

            actualizarCatalogo();

            searchInput.focus();

        });

    }


    /* ======================================================
       RESTABLECER TODOS LOS FILTROS
       ====================================================== */

    if (resetFiltersButton) {

        resetFiltersButton.addEventListener('click', () => {

            if (searchInput) {
                searchInput.value = '';
            }

            selectedCategory = 'Todos';
            paginaActual = 1;


            filterPills.forEach(pill => {

                const isAll =
                    pill.textContent.trim() === 'Todos';

                pill.classList.toggle('active', isAll);

                pill.setAttribute(
                    'aria-pressed',
                    String(isAll)
                );

            });


            actualizarCatalogo();

            searchInput?.focus();

        });

    }


    /* ======================================================
       ESTADO INICIAL DEL CATÁLOGO
       ====================================================== */

    previousPageButton?.addEventListener('click', () => {
        if (paginaActual > 1) {
            paginaActual--;
            actualizarCatalogo();
            document.getElementById('libreria-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });

    nextPageButton?.addEventListener('click', () => {
        const totalPaginas = Math.max(
            1,
            Math.ceil(totalLibrosFiltrados / LIBROS_POR_PAGINA)
        );

        if (paginaActual < totalPaginas) {
            paginaActual++;
            actualizarCatalogo();
            document.getElementById('libreria-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });

    actualizarCatalogo();

}

/* ==========================================================
   ESTADÍSTICAS DINÁMICAS DEL CATÁLOGO
   ========================================================== */

async function actualizarEstadisticas(libros) {

    const totalLibros =
        document.getElementById('statLibros');

    const totalAutores =
        document.getElementById('statAutores');

    const totalCategorias =
        document.getElementById('statCategorias');


    // Número de libros activos del catálogo

    if (totalLibros) {

        totalLibros.textContent = libros.length;

    }


    // Número de autores únicos del catálogo

    const autoresUnicos = new Set(
        libros
            .map(libro => libro.autor_id)
            .filter(id => id !== null && id !== undefined)
    );

    if (totalAutores) {

        totalAutores.textContent = autoresUnicos.size;

    }


    // Número de categorías activas

    if (totalCategorias) {

        try {

            const response = await fetch(
                'http://localhost:3000/api/categorias'
            );

            if (!response.ok) {
                throw new Error(
                    'No se han podido obtener las categorías'
                );
            }

            const categorias = await response.json();

            totalCategorias.textContent = categorias.length;

        } catch (error) {

            console.error(
                'Error al cargar las estadísticas:',
                error
            );

            totalCategorias.textContent = '—';

        }

    }

}
