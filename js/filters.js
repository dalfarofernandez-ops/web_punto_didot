/* ==========================================================================
   FILTERS
   Filtros visuales reutilizables
   ========================================================================== */

export function initFilters() {

    const filterPills =
        document.querySelectorAll(".filter-pill");

    const postCards =
        document.querySelectorAll(".post-card");

    if (!filterPills.length || !postCards.length) {
        return;
    }


    /* ==========================================================
       CATEGORÍAS
       ========================================================== */

    const categoryMap = {
        "Todos": "all",
        "Escritura": "escritura",
        "Autoedición": "autoedicion",
        "Marketing": "marketing",
        "Diseño editorial": "diseno",
        "Casos de éxito": "casos"
    };


    /* ==========================================================
       FILTRADO
       ========================================================== */

    function matchesCategory(card, selectedCategory) {

        if (selectedCategory === "all") {
            return true;
        }

        const category =
            card.dataset.category;

        if (!category) {
            return false;
        }

        return category === selectedCategory;
    }


    /* ==========================================================
       ACTUALIZAR TARJETAS
       ========================================================== */

    function updateCards(selectedCategory) {

        postCards.forEach(card => {

            const shouldShow =
                matchesCategory(
                    card,
                    selectedCategory
                );

            card.hidden = !shouldShow;

        });

    }


    /* ==========================================================
       BOTONES
       ========================================================== */

    filterPills.forEach(pill => {

        pill.addEventListener("click", () => {

            filterPills.forEach(item => {

                item.classList.remove("active");
                item.setAttribute("aria-pressed", "false");

            });

            pill.classList.add("active");
            pill.setAttribute("aria-pressed", "true");


            const selectedCategory =
                categoryMap[
                    pill.textContent.trim()
                ];


            if (!selectedCategory) {
                return;
            }


            updateCards(selectedCategory);

        });

    });

}