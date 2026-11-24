/* ==========================================================================
   FAQ
   Acordeón y buscador de preguntas frecuentes
   ========================================================================== */

export function initFaq() {

    initAccordion();
    initSearch();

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

                    item.classList.remove("open");

                    const question =
                        item.querySelector(".faq-question");

                    if (question) {

                        question.setAttribute(
                            "aria-expanded",
                            "false"
                        );

                    }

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


    searchInput.addEventListener("input", () => {

        const term =
            searchInput.value
                .trim()
                .toLowerCase();


        groups.forEach((group) => {

            let anyVisible = false;


            group
                .querySelectorAll(".faq-item")
                .forEach((item) => {

                    const match =
                        term === "" ||
                        item.textContent
                            .toLowerCase()
                            .includes(term);


                    item.hidden = !match;


                    if (match) {

                        anyVisible = true;

                    } else {

                        /* Si desaparece por el filtro,
                           también cerramos el acordeón */

                        item.classList.remove("open");

                        const question =
                            item.querySelector(
                                ".faq-question"
                            );

                        if (question) {

                            question.setAttribute(
                                "aria-expanded",
                                "false"
                            );

                        }

                    }

                });


            /* Ocultar el grupo completo
               si no contiene resultados */

            group.hidden = !anyVisible;

        });

    });

}