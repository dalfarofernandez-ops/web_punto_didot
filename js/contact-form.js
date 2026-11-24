/* ==========================================================================
   CONTACT FORM
   Gestión del formulario de contacto y mensaje de éxito.
   ========================================================================== */

export function initContactForm() {

    const form =
        document.getElementById("contactForm");

    const success =
        document.getElementById("formSuccess");

    if (!form || !success) return;


    /* ----------------------------------------------------------------------
       ENVÍO
       ---------------------------------------------------------------------- */

    form.addEventListener("submit", (event) => {

        event.preventDefault();


        /* --------------------------------------------------------------
           VALIDACIÓN NATIVA
           -------------------------------------------------------------- */

        if (!form.checkValidity()) {

            form.reportValidity();

            return;

        }


        /* --------------------------------------------------------------
           ENVÍO REAL
           
           Aquí conectaremos posteriormente el formulario
           con el servicio/backend que utilicemos.
           -------------------------------------------------------------- */


        /* --------------------------------------------------------------
           MOSTRAR ÉXITO
           -------------------------------------------------------------- */

        form.hidden = true;

        success.hidden = false;

        success.classList.add("visible");


        /* --------------------------------------------------------------
           LLEVAR EL MENSAJE AL CENTRO DE LA PANTALLA
           -------------------------------------------------------------- */

        success.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

    });

}