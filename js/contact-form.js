
/* ==========================================================================
   CONTACT FORM
   Gestión del envío real del formulario de contacto
   ========================================================================== */

const CONTACT_API = "http://localhost:3000/api/contacto";
const initializedForms = new WeakSet();

export function initContactForm() {
    const form = document.getElementById("contactForm");
    const success = document.getElementById("formSuccess");
    const submitButton = form?.querySelector(".form-submit");

    if (!form || !success || !submitButton || initializedForms.has(form)) return;

    initializedForms.add(form);

    const originalText = submitButton.textContent.trim();
    let enviando = false;

    const errorMessage = document.createElement("p");
    errorMessage.className = "form-error";
    errorMessage.setAttribute("role", "alert");
    errorMessage.hidden = true;
    submitButton.before(errorMessage);

    function showError(message) {
        errorMessage.textContent = message;
        errorMessage.hidden = false;
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (enviando) return;

        errorMessage.hidden = true;
        errorMessage.textContent = "";

        if (!form.reportValidity()) return;

        const formData = new FormData(form);
        const read = (name) => String(formData.get(name) ?? "").trim();

        const datos = {
            nombre: read("nombre"),
            email: read("email"),
            telefono: read("telefono"),
            genero: formData.get("genero"),
            asunto: formData.get("asunto"),
            mensaje: read("mensaje"),
            privacidad_aceptada: formData.has("privacidad")
        };

        if (!datos.nombre || !datos.email || !datos.mensaje) {
            showError("Completa el nombre, el correo electrónico y el mensaje.");
            return;
        }

        if (!datos.privacidad_aceptada) {
            showError("Debes aceptar la política de privacidad.");
            return;
        }

        enviando = true;
        submitButton.disabled = true;
        submitButton.textContent = "Enviando mensaje...";
        form.setAttribute("aria-busy", "true");

        try {
            const response = await fetch(CONTACT_API, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(datos)
            });

            if (response.status !== 201) {
                const resultado = await response.json().catch(() => null);
                throw new Error(
                    typeof resultado?.error === "string" && resultado.error.trim()
                        ? resultado.error
                        : "No se ha podido enviar la consulta."
                );
            }

            form.reset();
            form.hidden = true;
            success.hidden = false;
            success.classList.add("visible");
            success.scrollIntoView({
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                    ? "auto" : "smooth",
                block: "center"
            });

        } catch (error) {
            showError(error instanceof TypeError
                ? "No se ha podido conectar con el servidor. Inténtalo de nuevo."
                : error.message || "Se ha producido un error inesperado.");
        } finally {
            enviando = false;
            submitButton.disabled = false;
            submitButton.textContent = originalText;
            form.removeAttribute("aria-busy");
        }
    });
}
