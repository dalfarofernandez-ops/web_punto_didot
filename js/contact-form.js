/* ==========================================================================
   CONTACT FORM
   Gestión del envío real del formulario de contacto.
   ========================================================================== */

const CONTACT_API = "http://localhost:3000/api/contacto";

export function initContactForm() {

    const form = document.getElementById("contactForm");
    const success = document.getElementById("formSuccess");

    if (!form || !success) return;

    const submitButton = form.querySelector(".form-submit");
    const originalText = submitButton.textContent.trim();

    let enviando = false;

    /* ----------------------------------------------------------------------
       MENSAJE DE ERROR
       ---------------------------------------------------------------------- */

    const errorMessage = document.createElement("p");

    errorMessage.className = "form-error";
    errorMessage.setAttribute("role", "alert");
    errorMessage.hidden = true;

    submitButton.before(errorMessage);

    /* ----------------------------------------------------------------------
       ENVÍO DEL FORMULARIO
       ---------------------------------------------------------------------- */

    form.addEventListener("submit", async (event) => {

        event.preventDefault();

        if (enviando) return;

        errorMessage.hidden = true;
        errorMessage.textContent = "";

        /* VALIDACIÓN NATIVA */

        if (!form.checkValidity()) {

            form.reportValidity();
            return;

        }

        /* RECOGER LOS DATOS */

        const formData = new FormData(form);

        const datos = {
            nombre: formData.get("nombre").trim(),
            email: formData.get("email").trim(),
            telefono: formData.get("telefono").trim(),
            genero: formData.get("genero"),
            asunto: formData.get("asunto"),
            mensaje: formData.get("mensaje").trim(),
            privacidad_aceptada: formData.has("privacidad")
        };

        /* ESTADO DE ENVÍO */

        enviando = true;

        submitButton.disabled = true;
        submitButton.textContent = "Enviando mensaje...";

        form.setAttribute("aria-busy", "true");

        try {

            /* PETICIÓN AL BACKEND */

            const response = await fetch(CONTACT_API, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(datos)
            });

            const resultado = await response.json();

            /* COMPROBAR LA RESPUESTA */

            if (response.status !== 201) {

                throw new Error(
                    resultado.error ||
                    "No se ha podido enviar la consulta."
                );

            }

            /* MOSTRAR ÉXITO */

            form.reset();
            form.hidden = true;

            success.hidden = false;
            success.classList.add("visible");

            success.scrollIntoView({
                behavior: window.matchMedia(
                    "(prefers-reduced-motion: reduce)"
                ).matches ? "auto" : "smooth",
                block: "center"
            });

        } catch (error) {

            /* MOSTRAR ERROR */

            errorMessage.textContent =
                error instanceof TypeError
                    ? "No se ha podido conectar con el servidor. Inténtalo de nuevo."
                    : error instanceof SyntaxError
                        ? "El servidor ha devuelto una respuesta inesperada."
                        : error.message;

            errorMessage.hidden = false;

        } finally {

            /* RESTAURAR EL BOTÓN */

            enviando = false;

            submitButton.disabled = false;
            submitButton.textContent = originalText;

            form.removeAttribute("aria-busy");

        }

    });

}