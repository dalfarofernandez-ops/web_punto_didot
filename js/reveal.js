/* ==========================================================================
   SCROLL REVEAL
   ========================================================================== */

export function initReveal() {

    const elements = document.querySelectorAll(".reveal");

    if (!elements.length) return;

    /* ----------------------------------------------------------------------
       REDUCIR ANIMACIONES SI EL USUARIO LO HA SOLICITADO
       ---------------------------------------------------------------------- */

    const prefersReducedMotion =
        window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

    if (prefersReducedMotion) {

        elements.forEach(element => {
            element.classList.add("visible");
        });

        return;
    }

    /* ----------------------------------------------------------------------
       INTERSECTION OBSERVER
       ---------------------------------------------------------------------- */

    const observer = new IntersectionObserver(
        (entries) => {

            entries.forEach(entry => {

                if (!entry.isIntersecting) return;

                const element = entry.target;

                const delay =
                    Number(element.dataset.revealDelay) || 0;

                setTimeout(() => {

                    element.classList.add("visible");

                }, delay);

                observer.unobserve(element);

            });

        },
        {
            threshold: 0.12
        }
    );

    /* ----------------------------------------------------------------------
       OBSERVAR ELEMENTOS
       ---------------------------------------------------------------------- */

    elements.forEach(element => {

        observer.observe(element);

    });

}