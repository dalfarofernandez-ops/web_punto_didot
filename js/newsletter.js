/* ==========================================================================
   NEWSLETTER
   Gestión del formulario de suscripción al boletín.
   ========================================================================== */

export function initNewsletter() {

    const form = document.getElementById('newsletterForm');
    const success = document.getElementById('newsletterSuccess');

    if (!form || !success) return;

    form.addEventListener('submit', (event) => {

        event.preventDefault();

        const emailInput = form.querySelector('input[type="email"]');
        const email = emailInput?.value.trim();

        if (!email || !emailInput.checkValidity()) {
            emailInput?.reportValidity();
            return;
        }

        // Evitar envíos repetidos
        const submitButton = form.querySelector('button[type="submit"]');

        if (submitButton) {
            submitButton.disabled = true;
        }

        /*
         * Estado visual provisional.
         * El formulario todavía no está conectado
         * con ningún servicio real de newsletter.
         */

        form.hidden = true;

        success.hidden = false;
        success.classList.add('visible');

    });

}