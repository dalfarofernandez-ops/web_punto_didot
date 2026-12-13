
/* ==========================================================================
   FAQ
   Acordeón y buscador de preguntas frecuentes
   Punto Didot
   ========================================================================== */

export function initFaq() {

    initAccordion();
    initSearch();

}


/* ==========================================================================
   NORMALIZAR TEXTO
   Permite buscar independientemente de las tildes y mayúsculas
   ========================================================================== */

function normalizeText(text) {

    return text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

}


/* ==========================================================================
   CERRAR PREGUNTA
   ========================================================================== */

function closeItem(item) {

    item.classList.remove("open");

    const question =
        item.querySelector(".faq-question");

    if (question) {

        question.setAttribute(
            "aria-expanded",
            "false"
        );

    }

}


/* ==========================================================================
   ACORDEÓN
   ========================================================================== */

function initAccordion() {

    const buttons =
        document.querySelectorAll(".faq-question");

    if (!buttons.length) return;


    buttons.forEach((button) => {

        button.addEventListener("click", () => {

            const current =
                button.closest(".faq-item");

            if (!current) return;

            const isOpen =
                current.classList.contains("open");


            /* Cerrar las demás preguntas */

            document
                .querySelectorAll(".faq-item.open")
                .forEach((item) => {

                    if (item === current) return;

                    closeItem(item);

                });


            /* Alternar la pregunta actual */

            current.classList.toggle(
                "open",
                !isOpen
            );

            button.setAttribute(
                "aria-expanded",
                String(!isOpen)
            );

        });

    });

}


/* ==========================================================================
   BUSCADOR
   ========================================================================== */

function initSearch() {

    const searchInput =
        document.getElementById("faqSearch");

    if (!searchInput) return;


    const groups =
        document.querySelectorAll(".faq-group");

    if (!groups.length) return;


    /* Contador de resultados */

    let resultsCounter =
        document.getElementById("faqResultsCount");


    /* Crear contador si no existe en el HTML */

    if (!resultsCounter) {

        resultsCounter =
            document.createElement("p");

        resultsCounter.id =
            "faqResultsCount";

        resultsCounter.className =
            "faq-results-count";

        searchInput.parentElement.after(
            resultsCounter
        );

    }

    resultsCounter.setAttribute(
        "role",
        "status"
    );

    resultsCounter.setAttribute(
        "aria-live",
        "polite"
    );


    /* Mensaje sin resultados */

    let noResults =
        document.getElementById("faqNoResults");


    /* Crear mensaje si no existe en el HTML */

    if (!noResults) {

        noResults =
            document.createElement("div");

        noResults.id =
            "faqNoResults";

        noResults.className =
            "faq-no-results";

        noResults.textContent =
            "No hemos encontrado preguntas que coincidan con tu búsqueda. Prueba con otras palabras.";

        resultsCounter.after(noResults);

    }


    /* ======================================================================
       FILTRAR PREGUNTAS
       ====================================================================== */

    function filterQuestions() {

        const term =
            normalizeText(searchInput.value);

        let totalVisible = 0;


        groups.forEach((group) => {

            let anyVisible = false;


            group
                .querySelectorAll(".faq-item")
                .forEach((item) => {

                    const text =
                        normalizeText(item.textContent);

                    const match =
                        term === "" ||
                        text.includes(term);


                    /* Mostrar u ocultar pregunta */

                    item.hidden = !match;


                    if (match) {

                        anyVisible = true;

                        totalVisible++;

                    } else {

                        closeItem(item);

                    }

                });


            /* Ocultar grupos sin coincidencias */

            group.hidden = !anyVisible;

        });


        /* Actualizar contador */

        resultsCounter.hidden =
            term === "" || totalVisible === 0;


        if (totalVisible === 1) {

            resultsCounter.textContent =
                "1 pregunta encontrada";

        } else {

            resultsCounter.textContent =
                `${totalVisible} preguntas encontradas`;

        }


        /* Mostrar aviso si no hay resultados */

        noResults.hidden =
            term === "" || totalVisible > 0;

    }


    /* ======================================================================
       RESTABLECER BÚSQUEDA
       ====================================================================== */

    function resetSearch() {

        searchInput.value = "";

        filterQuestions();

    }


    /* Buscar mientras el usuario escribe */

    searchInput.addEventListener(
        "input",
        filterQuestions
    );


    /* Restablecer búsqueda al pulsar Escape */

    searchInput.addEventListener("keydown", (event) => {

        if (event.key === "Escape") {

            resetSearch();

        }

    });


    /* ======================================================================
       NAVEGACIÓN POR CATEGORÍAS
       ====================================================================== */

    const categoryLinks =
        document.querySelectorAll('a[href^="#"]');


    categoryLinks.forEach((link) => {

        const targetId =
            link.getAttribute("href").slice(1);

        if (!targetId) return;

        const target =
            document.getElementById(targetId);

        if (!target) return;


        /* Solo enlaces a grupos de preguntas */

        if (
            !target.matches(".faq-group") &&
            !target.closest(".faq-group")
        ) {

            return;

        }


        link.addEventListener("click", () => {

            resetSearch();

        });

    });


    /* Inicializar estado del buscador */

    filterQuestions();

}
