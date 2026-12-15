
/* ==========================================================================
   HOME · LIBROS DESTACADOS
   Carga dinámica del catálogo en la página de inicio
   ========================================================================== */

(() => {

    'use strict';

    const API_BASE = 'http://localhost:3000';
    const API_LIBROS = `${API_BASE}/api/libros`;

    const LIMITE_LIBROS = 4;

    const formatoPrecio = new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency: 'EUR'
    });


    /* ======================================================================
       CREACIÓN SEGURA DE ELEMENTOS
       ====================================================================== */

    function crearElemento(etiqueta, clase, texto) {

        const elemento = document.createElement(etiqueta);

        if (clase) {
            elemento.className = clase;
        }

        if (texto !== undefined && texto !== null) {
            elemento.textContent = String(texto);
        }

        return elemento;

    }


    /* ======================================================================
       FORMATO DEL PRECIO
       ====================================================================== */

    function formatearPrecio(precio) {

        if (
            precio === null ||
            precio === undefined ||
            String(precio).trim() === ''
        ) {
            return 'Consultar precio';
        }

        const importe = Number(precio);

        return Number.isFinite(importe) && importe >= 0
            ? formatoPrecio.format(importe)
            : 'Consultar precio';

    }


    /* ======================================================================
       PORTADA NO DISPONIBLE
       ====================================================================== */

    function mostrarPortadaAlternativa(contenedor) {

        const mensaje = crearElemento(
            'span',
            'home-book-cover-placeholder',
            'Portada no disponible'
        );

        contenedor.replaceChildren(mensaje);

    }


    /* ======================================================================
       CREACIÓN DE LA PORTADA
       ====================================================================== */

    function crearPortada(libro) {

        const contenedor = crearElemento(
            'div',
            'home-book-cover'
        );

        const ruta = String(libro.portada ?? '').trim();

        // Admitir únicamente las rutas de portadas del backend.
        const rutaValida =
            /^\/uploads\/portadas\/[^/\\?#]+\.(jpe?g|png)$/i.test(ruta);

        if (!rutaValida) {

            mostrarPortadaAlternativa(contenedor);

            return contenedor;

        }

        const imagen = document.createElement('img');

        imagen.alt = `Portada de ${libro.titulo ?? 'libro'}`;
        imagen.loading = 'lazy';
        imagen.decoding = 'async';

        imagen.addEventListener('error', () => {

            mostrarPortadaAlternativa(contenedor);

        }, { once: true });

        imagen.src = `${API_BASE}${ruta}`;

        contenedor.appendChild(imagen);

        return contenedor;

    }


    /* ======================================================================
       CREACIÓN DE LA TARJETA
       ====================================================================== */

    function crearTarjeta(libro) {

        const tarjeta = crearElemento(
            'article',
            'home-book-card'
        );

        const portada = crearPortada(libro);

        const contenido = crearElemento(
            'div',
            'home-book-content'
        );

        const categoria = crearElemento(
            'span',
            'home-book-category',
            libro.categoria || 'Literatura'
        );

        const titulo = crearElemento(
            'h3',
            'home-book-title',
            libro.titulo || 'Libro sin título'
        );

        const autor = crearElemento(
            'p',
            'home-book-author',
            libro.autor || 'Autor no indicado'
        );

        const metadata = crearElemento(
            'div',
            'home-book-metadata'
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


        /* PRECIO Y ENLACE */

        const parteInferior = crearElemento(
            'div',
            'home-book-bottom'
        );

        const precio = crearElemento(
            'p',
            'home-book-price',
            formatearPrecio(libro.precio)
        );

        const enlace = crearElemento(
            'a',
            'home-book-link',
            'Ver libro'
        );

        const parametros = new URLSearchParams();

        parametros.set('id', String(libro.id));

        enlace.href =
            `detalle-libro.html?${parametros.toString()}`;

        enlace.setAttribute(
            'aria-label',
            `Ver libro: ${libro.titulo || 'Detalle del libro'}`
        );

        const flecha = crearElemento(
            'span',
            null,
            '→'
        );

        flecha.setAttribute('aria-hidden', 'true');

        enlace.appendChild(flecha);


        /* CONSTRUCCIÓN DE LA TARJETA */

        parteInferior.append(
            precio,
            enlace
        );

        contenido.append(
            categoria,
            titulo,
            autor,
            metadata,
            parteInferior
        );

        tarjeta.append(
            portada,
            contenido
        );

        return tarjeta;

    }


    /* ======================================================================
       SELECCIÓN DE LIBROS
       ====================================================================== */

    function seleccionarLibros(libros) {

        return libros

            // Mostrar únicamente libros válidos y disponibles.
            .filter(libro =>

                libro &&
                Number.isSafeInteger(Number(libro.id)) &&
                Number(libro.id) > 0 &&
                Number(libro.stock) > 0

            )

            // Priorizar las incorporaciones más recientes.
            .sort((a, b) => Number(b.id) - Number(a.id))

            // Mostrar un máximo de cuatro libros.
            .slice(0, LIMITE_LIBROS);

    }


    /* ======================================================================
       CARGA DEL CATÁLOGO
       ====================================================================== */

    async function cargarLibrosInicio() {

        const grid = document.getElementById('homeBooksGrid');

        const estado = document.getElementById('homeBooksStatus');

        if (!grid || !estado) {
            return;
        }

        grid.replaceChildren();

        grid.setAttribute('aria-busy', 'true');

        estado.hidden = false;
        estado.textContent = 'Cargando libros...';

        const controlador = new AbortController();

        const temporizador = setTimeout(() => {

            controlador.abort();

        }, 10000);

        try {

            const respuesta = await fetch(API_LIBROS, {

                method: 'GET',
                cache: 'no-store',
                signal: controlador.signal

            });

            if (!respuesta.ok) {

                throw new Error(
                    `Error HTTP ${respuesta.status}`
                );

            }

            const libros = await respuesta.json();

            if (!Array.isArray(libros)) {

                throw new Error(
                    'Formato de catálogo no válido'
                );

            }

            const seleccion = seleccionarLibros(libros);

            if (seleccion.length === 0) {

                estado.textContent =
                    'Actualmente no hay libros disponibles. ' +
                    'Visita nuestra librería para consultar el catálogo.';

                return;

            }

            const fragmento = document.createDocumentFragment();

            seleccion.forEach(libro => {

                fragmento.appendChild(
                    crearTarjeta(libro)
                );

            });

            grid.appendChild(fragmento);

            estado.hidden = true;

        } catch (error) {

            grid.replaceChildren();

            estado.hidden = false;

            estado.textContent =
                'No hemos podido cargar los libros en este momento. ' +
                'Puedes visitar nuestra librería para consultar el catálogo.';

            console.error(
                'Error al cargar los libros de inicio:',
                error
            );

        } finally {

            clearTimeout(temporizador);

            grid.setAttribute('aria-busy', 'false');

        }

    }


    /* ======================================================================
       INICIALIZACIÓN
       ====================================================================== */

    if (document.readyState === 'loading') {

        document.addEventListener(
            'DOMContentLoaded',
            cargarLibrosInicio,
            { once: true }
        );

    } else {

        cargarLibrosInicio();

    }

})();
