
// ==========================================================
// ADMINISTRACIÓN DE CONSULTAS DE CONTACTO - PUNTO DIDOT
// ==========================================================

const CONTACT_API = "http://localhost:3000/api/contacto/admin";

const ESTADOS = Object.freeze({
    pendiente: "Pendiente",
    leida: "Leída",
    respondida: "Respondida",
    archivada: "Archivada"
});

const contactsContainer = document.getElementById("adminContacts");
const statusFilter = document.getElementById("contactStatusFilter");
const refreshButton = document.getElementById("refreshContacts");
const resultsCount = document.getElementById("contactResultsCount");
const errorContainer = document.getElementById("contactError");
const logoutButton = document.getElementById("adminLogout");

let cargando = false;
let guardando = false;
let detalleAbierto = null;
let cargandoDetalle = false;
let sesionFinalizada = false;


// ==========================================================
// AUTENTICACIÓN
// ==========================================================

function cerrarSesion() {
    sesionFinalizada = true;

    localStorage.removeItem("puntoDidotToken");
    localStorage.removeItem("puntoDidotUser");

    contactsContainer.replaceChildren();

    window.location.replace("../index.html");
}


function comprobarSesion() {
    const token = localStorage.getItem("puntoDidotToken");

    if (!token) {
        cerrarSesion();
        return false;
    }

    return true;
}


// ==========================================================
// PETICIONES AL BACKEND
// ==========================================================

async function solicitarAPI(ruta = "", opciones = {}) {

    const token = localStorage.getItem("puntoDidotToken");

    if (!token || sesionFinalizada) {
        cerrarSesion();
        throw new Error("La sesión ha finalizado.");
    }

    const response = await fetch(`${CONTACT_API}${ruta}`, {
        ...opciones,
        cache: "no-store",
        headers: {
            ...opciones.headers,
            Authorization: `Bearer ${token}`
        }
    });

    if (response.status === 401) {
        cerrarSesion();
        throw new Error("Tu sesión ha caducado.");
    }

    if (response.status === 403) {
        sesionFinalizada = true;
        contactsContainer.replaceChildren();

        window.location.replace("../index.html");

        throw new Error(
            "No tienes permisos de administración."
        );
    }

    const resultado = await response.json();

    if (!response.ok) {
        throw new Error(
            resultado.error ||
            "No se ha podido completar la operación."
        );
    }

    return resultado;
}


// ==========================================================
// FUNCIONES AUXILIARES
// ==========================================================

function crearElemento(etiqueta, clase = "", texto = "") {

    const elemento = document.createElement(etiqueta);

    if (clase) {
        elemento.className = clase;
    }

    elemento.textContent = texto;

    return elemento;
}


function formatearFecha(fecha) {

    if (!fecha) {
        return "No disponible";
    }

    const fechaConvertida = new Date(fecha);

    if (Number.isNaN(fechaConvertida.getTime())) {
        return "Fecha no disponible";
    }

    return fechaConvertida.toLocaleString("es-ES", {
        timeZone: "Europe/Madrid",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}


function mostrarError(mensaje) {

    if (sesionFinalizada) return;

    errorContainer.textContent = mensaje;
    errorContainer.hidden = false;
}


function ocultarError() {

    errorContainer.textContent = "";
    errorContainer.hidden = true;
}


function mensajeError(error) {

    if (error instanceof TypeError) {
        return "No se ha podido conectar con el servidor.";
    }

    if (error instanceof SyntaxError) {
        return "El servidor ha devuelto una respuesta inesperada.";
    }

    return error.message || "Se ha producido un error.";
}


function crearIndicadorEstado(estado) {

    const estadoValido = Object.hasOwn(ESTADOS, estado);

    return crearElemento(
        "span",
        estadoValido
            ? `admin-book-status contact-status-${estado}`
            : "admin-book-status",
        estadoValido
            ? ESTADOS[estado]
            : "Desconocido"
    );
}


function actualizarControles() {

    const ocupado =
        cargando ||
        guardando ||
        cargandoDetalle ||
        sesionFinalizada;

    statusFilter.disabled = ocupado;
    refreshButton.disabled = ocupado;

    contactsContainer
        .querySelectorAll(".admin-contact-view")
        .forEach(button => {
            button.disabled = ocupado;
        });
}


// ==========================================================
// CARGA DE CONSULTAS
// ==========================================================

async function cargarConsultas() {

    if (
        cargando ||
        guardando ||
        cargandoDetalle ||
        sesionFinalizada
    ) {
        return;
    }

    cargando = true;

    ocultarError();
    actualizarControles();

    detalleAbierto = null;

    contactsContainer.setAttribute("aria-busy", "true");
    resultsCount.textContent = "";

    contactsContainer.replaceChildren(
        crearElemento(
            "p",
            "admin-empty",
            "Cargando consultas..."
        )
    );

    try {

        const estado = statusFilter.value;

        const ruta = estado
            ? `?estado=${encodeURIComponent(estado)}`
            : "";

        const consultas = await solicitarAPI(ruta);

        if (!Array.isArray(consultas)) {
            throw new Error(
                "El formato del listado no es válido."
            );
        }

        if (sesionFinalizada) return;

        renderizarConsultas(consultas);

    } catch (error) {

        contactsContainer.replaceChildren();

        mostrarError(mensajeError(error));

    } finally {

        cargando = false;

        contactsContainer.setAttribute("aria-busy", "false");

        actualizarControles();
    }
}


// ==========================================================
// LISTADO DE CONSULTAS
// ==========================================================

function renderizarConsultas(consultas) {

    contactsContainer.replaceChildren();

    resultsCount.textContent =
        consultas.length === 1
            ? "1 consulta"
            : `${consultas.length} consultas`;

    if (consultas.length === 0) {

        contactsContainer.append(
            crearElemento(
                "p",
                "admin-empty",
                "No hay consultas para el estado seleccionado."
            )
        );

        return;
    }

    const fragmento = document.createDocumentFragment();

    consultas.forEach(consulta => {

        const tarjeta = crearElemento(
            "article",
            "admin-author-card admin-contact-card"
        );

        const contenido = crearElemento(
            "div",
            "admin-author-main"
        );

        const encabezado = crearElemento(
            "div",
            "admin-author-heading"
        );

        encabezado.append(
            crearElemento(
                "p",
                "admin-author-category",
                `Consulta #${consulta.id}`
            ),
            crearIndicadorEstado(consulta.estado)
        );

        const asunto = crearElemento(
            "h3",
            "admin-author-name",
            consulta.asunto
        );

        const remitente = crearElemento(
            "div",
            "admin-author-biography"
        );

        remitente.append(
            crearElemento(
                "p",
                "admin-contact-sender",
                consulta.nombre
            ),
            crearElemento(
                "p",
                "admin-contact-email",
                consulta.email
            )
        );

        const datos = crearElemento(
            "div",
            "admin-author-data"
        );

        datos.append(
            crearElemento(
                "span",
                "",
                `Recibida: ${formatearFecha(
                    consulta.fecha_creacion
                )}`
            )
        );

        contenido.append(
            encabezado,
            asunto,
            remitente,
            datos
        );

        const acciones = crearElemento(
            "div",
            "admin-author-actions"
        );

        const boton = crearElemento(
            "button",
            "btn-secondary admin-contact-view",
            "Ver consulta"
        );

        boton.type = "button";
        boton.setAttribute("aria-expanded", "false");

        boton.addEventListener("click", () => {
            abrirConsulta(consulta.id, tarjeta, boton);
        });

        acciones.append(boton);

        tarjeta.append(contenido, acciones);

        fragmento.append(tarjeta);
    });

    contactsContainer.append(fragmento);
}


// ==========================================================
// APERTURA Y CIERRE DEL DETALLE
// ==========================================================

function cerrarDetalle(devolverFoco = false) {

    if (!detalleAbierto || guardando) return;

    const { contenedor, boton } = detalleAbierto;

    contenedor.remove();

    boton.textContent = "Ver consulta";
    boton.setAttribute("aria-expanded", "false");
    boton.removeAttribute("aria-controls");

    detalleAbierto = null;

    if (devolverFoco) {
        boton.focus();
    }
}


async function abrirConsulta(id, tarjeta, boton) {

    if (
        cargando ||
        guardando ||
        cargandoDetalle ||
        sesionFinalizada
    ) {
        return;
    }

    if (detalleAbierto?.id === id) {
        cerrarDetalle(true);
        return;
    }

    cerrarDetalle();
    ocultarError();

    cargandoDetalle = true;

    actualizarControles();

    boton.textContent = "Cargando...";

    try {

        const consulta = await solicitarAPI(
            `/${encodeURIComponent(id)}`
        );

        if (sesionFinalizada) return;

        renderizarDetalle(consulta, tarjeta, boton);

    } catch (error) {

        mostrarError(mensajeError(error));

        boton.textContent = "Ver consulta";

    } finally {

        cargandoDetalle = false;

        actualizarControles();
    }
}


// ==========================================================
// DETALLE DE LA CONSULTA
// ==========================================================

function renderizarDetalle(consulta, tarjeta, boton) {

    const detalle = crearElemento(
        "section",
        "admin-order-detail admin-contact-detail"
    );

    detalle.id = `contactDetail-${consulta.id}`;

    const cabecera = crearElemento(
        "div",
        "admin-page-intro"
    );

    const titulos = crearElemento("div");

    const titulo = crearElemento(
        "h2",
        "",
        `Consulta #${consulta.id}`
    );

    titulo.id = `contactTitle-${consulta.id}`;
    titulo.tabIndex = -1;

    detalle.setAttribute("aria-labelledby", titulo.id);

    titulos.append(
        crearElemento(
            "p",
            "admin-eyebrow",
            "Detalle de la consulta"
        ),
        titulo
    );

    const cerrar = crearElemento(
        "button",
        "btn-secondary",
        "Cerrar"
    );

    cerrar.type = "button";

    cerrar.addEventListener("click", () => {
        cerrarDetalle(true);
    });

    cabecera.append(titulos, cerrar);

    const informacion = crearElemento(
        "div",
        "admin-order-info admin-contact-info"
    );

    function agregarDato(etiqueta, valor) {

        const parrafo = crearElemento("p");

        parrafo.append(
            crearElemento("strong", "", `${etiqueta}: `),
            document.createTextNode(
                valor === null ||
                valor === undefined ||
                valor === ""
                    ? "No indicado"
                    : String(valor)
            )
        );

        informacion.append(parrafo);
    }

    agregarDato("Nombre", consulta.nombre);
    agregarDato("Correo electrónico", consulta.email);
    agregarDato("Teléfono", consulta.telefono);
    agregarDato("Género literario", consulta.genero);
    agregarDato("Asunto", consulta.asunto);

    agregarDato(
        "Privacidad aceptada",
        Number(consulta.privacidad_aceptada) === 1
            ? "Sí"
            : "No"
    );

    agregarDato(
        "Fecha de recepción",
        formatearFecha(consulta.fecha_creacion)
    );

    agregarDato(
        "Última actualización",
        formatearFecha(consulta.fecha_actualizacion)
    );

    const mensaje = crearElemento(
        "div",
        "admin-contact-message"
    );

    mensaje.append(
        crearElemento("h3", "", "Mensaje"),
        crearElemento(
            "p",
            "admin-contact-message-text",
            consulta.mensaje
        )
    );

    const gestion = crearElemento(
        "div",
        "admin-contact-management"
    );

    const etiquetaEstado = crearElemento(
        "label",
        "",
        "Estado de la consulta:"
    );

    etiquetaEstado.htmlFor = `contactState-${consulta.id}`;

    const selectorEstado = crearElemento(
        "select",
        "admin-order-status"
    );

    selectorEstado.id = etiquetaEstado.htmlFor;

    Object.entries(ESTADOS).forEach(([valor, texto]) => {

        const opcion = crearElemento(
            "option",
            "",
            texto
        );

        opcion.value = valor;
        opcion.selected = valor === consulta.estado;

        selectorEstado.append(opcion);
    });

    const guardar = crearElemento(
        "button",
        "admin-save-button admin-contact-save",
        "Guardar estado"
    );

    guardar.type = "button";
    guardar.disabled = true;

    const aviso = crearElemento(
        "p",
        "admin-contact-feedback"
    );

    aviso.setAttribute("role", "status");
    aviso.setAttribute("aria-live", "polite");
    aviso.hidden = true;

    selectorEstado.addEventListener("change", () => {

        guardar.disabled =
            guardando ||
            selectorEstado.value === consulta.estado;

        aviso.hidden = true;
    });

    guardar.addEventListener("click", () => {

        actualizarEstado(
            consulta,
            selectorEstado,
            guardar,
            cerrar,
            aviso
        );
    });

    gestion.append(
        etiquetaEstado,
        selectorEstado,
        guardar
    );

    detalle.append(
        cabecera,
        informacion,
        mensaje,
        gestion,
        aviso
    );

    tarjeta.insertAdjacentElement("afterend", detalle);

    boton.textContent = "Ocultar consulta";
    boton.setAttribute("aria-expanded", "true");
    boton.setAttribute("aria-controls", detalle.id);

    detalleAbierto = {
        id: consulta.id,
        contenedor: detalle,
        boton
    };

    titulo.focus();
}


// ==========================================================
// ACTUALIZACIÓN DEL ESTADO
// ==========================================================

async function actualizarEstado(
    consulta,
    selector,
    boton,
    cerrar,
    aviso
) {

    if (guardando || sesionFinalizada) return;

    const nuevoEstado = selector.value;

    if (
        !Object.hasOwn(ESTADOS, nuevoEstado) ||
        nuevoEstado === consulta.estado
    ) {
        return;
    }

    guardando = true;

    selector.disabled = true;
    boton.disabled = true;
    cerrar.disabled = true;

    boton.textContent = "Guardando...";

    aviso.hidden = true;

    actualizarControles();
    ocultarError();

    let actualizado = false;

    try {

        await solicitarAPI(
            `/${encodeURIComponent(consulta.id)}/estado`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    estado: nuevoEstado
                })
            }
        );

        actualizado = true;

    } catch (error) {

        if (!sesionFinalizada) {

            aviso.textContent = mensajeError(error);
            aviso.className =
                "admin-contact-feedback is-error";

            aviso.hidden = false;
        }

    } finally {

        guardando = false;

        selector.disabled = false;
        cerrar.disabled = false;

        boton.textContent = "Guardar estado";

        boton.disabled =
            actualizado ||
            selector.value === consulta.estado;

        actualizarControles();
    }

    if (actualizado && !sesionFinalizada) {

        await cargarConsultas();

        if (!sesionFinalizada && errorContainer.hidden) {

            resultsCount.textContent +=
                " · Estado actualizado correctamente.";
        }
    }
}


// ==========================================================
// EVENTOS E INICIALIZACIÓN
// ==========================================================

logoutButton.addEventListener("click", cerrarSesion);

statusFilter.addEventListener("change", cargarConsultas);

refreshButton.addEventListener("click", cargarConsultas);

if (comprobarSesion()) {
    cargarConsultas();
}
