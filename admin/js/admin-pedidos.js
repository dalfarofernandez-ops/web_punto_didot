import { inicializarLogoutAdmin } from './admin-auth.js';

inicializarLogoutAdmin();

const ordersContainer = document.getElementById("adminOrders");
let pedidosCargados = [];
let pedidosBusqueda = "";
let pedidosPagina = 1;
let pedidosLimite = 10;

document.getElementById("ordersFiltersForm").addEventListener("submit", event => {
    event.preventDefault();
    pedidosBusqueda = document.getElementById("ordersSearch").value.trim().toLocaleLowerCase("es");
    pedidosPagina = 1;
    renderizarPedidos();
});

document.getElementById("ordersLimit").addEventListener("change", event => {
    pedidosLimite = Number(event.target.value);
    pedidosPagina = 1;
    renderizarPedidos();
});

document.getElementById("clearOrdersFilters").addEventListener("click", () => {
    document.getElementById("ordersSearch").value = "";
    document.getElementById("ordersLimit").value = "10";
    pedidosBusqueda = "";
    pedidosLimite = 10;
    pedidosPagina = 1;
    renderizarPedidos();
});

document.getElementById("previousOrdersPage").addEventListener("click", () => {
    if (pedidosPagina > 1) {
        pedidosPagina--;
        renderizarPedidos();
    }
});

document.getElementById("nextOrdersPage").addEventListener("click", () => {
    const total = obtenerPedidosFiltrados().length;
    if (pedidosPagina < Math.max(1, Math.ceil(total / pedidosLimite))) {
        pedidosPagina++;
        renderizarPedidos();
    }
});

async function cargarPedidos() {
    try {
        const response = await fetch("http://localhost:3000/api/pedidos/admin", {
            headers: {
                Authorization: `Bearer ${localStorage.getItem("puntoDidotToken")}`
            }
        });

        if (!response.ok) {
            throw new Error("No se han podido cargar los pedidos");
        }

        pedidosCargados = await response.json();
        pedidosPagina = 1;
        renderizarPedidos();
    } catch (error) {
        console.error("Error al cargar los pedidos:", error);

        ordersContainer.innerHTML = `
            <p class="admin-empty">
                No se han podido cargar los pedidos.
            </p>
        `;
    }
}

function obtenerClaseEstado(estado) {
    return `order-status-${estado}`;
}

function obtenerPedidosFiltrados() {
    if (!pedidosBusqueda) return pedidosCargados;

    return pedidosCargados.filter(pedido =>
        `${pedido.id} ${pedido.usuario} ${pedido.email} ${pedido.estado}`
            .toLocaleLowerCase("es")
            .includes(pedidosBusqueda)
    );
}

function renderizarPedidos() {
    const pedidos = obtenerPedidosFiltrados();
    const total = pedidos.length;
    const paginas = Math.max(1, Math.ceil(total / pedidosLimite));
    pedidosPagina = Math.min(pedidosPagina, paginas);
    const inicio = (pedidosPagina - 1) * pedidosLimite;
    const pedidosVisibles = pedidos.slice(inicio, inicio + pedidosLimite);

    if (pedidosVisibles.length === 0) {
        ordersContainer.innerHTML = `
            <p class="admin-empty">
                No hay pedidos realizados todavía.
            </p>
        `;
        document.getElementById("ordersResultsCount").textContent = "No se han encontrado pedidos.";
        document.getElementById("ordersPageInfo").textContent = `Página ${pedidosPagina} de ${paginas}`;
        document.getElementById("ordersCurrentPage").textContent = String(pedidosPagina);
        document.getElementById("ordersResultsInfo").hidden = false;
        document.getElementById("ordersPagination").hidden = true;
        return;
    }

    ordersContainer.innerHTML = pedidosVisibles.map(pedido => `
        <article class="admin-author-card">
            <div class="admin-author-main">
                <div class="admin-author-heading">
                    <p class="admin-author-category">
                        Pedido #${pedido.id}
                    </p>

                    <span class="admin-book-status ${obtenerClaseEstado(pedido.estado)}">
                        ${pedido.estado}
                    </span>
                </div>

                <h3 class="admin-author-name">
                    ${pedido.usuario}
                </h3>

                <p class="admin-author-biography">
                    ${pedido.email}
                </p>

                <div class="admin-author-data">
                    <span>
                        Fecha: ${formatearFecha(pedido.fecha_pedido)}
                    </span>

                    <span>
                        Total: ${Number(pedido.total).toFixed(2)} €
                    </span>
                </div>
            </div>

            <div class="admin-author-actions">
                <button
                    type="button"
                    class="btn-secondary"
                    data-order-id="${pedido.id}"
                >
                    Ver pedido
                </button>
            </div>
        </article>
    `).join("");

    document.getElementById("ordersResultsCount").textContent = total
        ? `Mostrando ${inicio + 1}–${Math.min(inicio + pedidosLimite, total)} de ${total} pedidos`
        : "No se han encontrado pedidos.";
    document.getElementById("ordersPageInfo").textContent = `Página ${pedidosPagina} de ${paginas}`;
    document.getElementById("ordersCurrentPage").textContent = String(pedidosPagina);
    document.getElementById("ordersResultsInfo").hidden = false;
    document.getElementById("ordersPagination").hidden = total === 0;
    document.getElementById("previousOrdersPage").disabled = pedidosPagina <= 1;
    document.getElementById("nextOrdersPage").disabled = pedidosPagina >= paginas;
}

function renderizarDetallePedido(pedido) {
    
    const button = document.querySelector(`[data-order-id="${pedido.id}"]`);

    const orderCard = button.closest(".admin-author-card");

    const existingDetail = orderCard.nextElementSibling;

    if (
        existingDetail &&
        existingDetail.classList.contains("admin-order-detail")
    ) {
        existingDetail.remove();
        return;
    }

    const detailContainer = document.createElement("section");

    detailContainer.className = "admin-order-detail";

    detailContainer.innerHTML = `
        <div class="admin-page-intro">
            <div>
                <p class="admin-eyebrow">Detalle del pedido</p>
                <h2>Pedido #${pedido.id}</h2>
            </div>

            <button
                type="button"
                class="btn-secondary"
                id="closeOrderDetail"
            >
                Cerrar
            </button>
        </div>

        <div class="admin-order-info">
            <p>
                <strong>Cliente:</strong>
                ${pedido.usuario}
            </p>

            <p>
                <strong>Email:</strong>
                ${pedido.email}
            </p>

            <p>
                <strong>Fecha:</strong>
                ${formatearFecha(pedido.fecha_pedido)}
            </p>

            <p>
                <strong>Estado:</strong>

                <select
                    id="orderStatus"
                    class="admin-order-status"
                    ${pedido.estado === "cancelado" ? "disabled" : ""}
                >
                    <option value="pendiente" ${pedido.estado === "pendiente" ? "selected" : ""}>
                        Pendiente
                    </option>

                    <option value="pagado" ${pedido.estado === "pagado" ? "selected" : ""}>
                        Pagado
                    </option>

                    <option value="enviado" ${pedido.estado === "enviado" ? "selected" : ""}>
                        Enviado
                    </option>

                    <option value="entregado" ${pedido.estado === "entregado" ? "selected" : ""}>
                        Entregado
                    </option>

                    <option value="cancelado" ${pedido.estado === "cancelado" ? "selected" : ""}>
                        Cancelado
                    </option>
                </select>
            </p>
        </div>

        <div class="admin-order-products">
            <h3>Libros del pedido</h3>

            ${pedido.libros.map(libro => `
                <article class="admin-order-product">
                    <div>
                        <h4>${libro.titulo}</h4>
                        <p>
                            Cantidad: ${libro.cantidad}
                        </p>
                    </div>

                    <strong>
                        ${(Number(libro.precio_unitario) * libro.cantidad).toFixed(2)} €
                    </strong>
                </article>
            `).join("")}
        </div>

        <div class="admin-order-total">
            <span>Total</span>
            <strong>${Number(pedido.total).toFixed(2)} €</strong>
        </div>
    `;

    orderCard.insertAdjacentElement(
        "afterend",
        detailContainer
    );

    detailContainer
        .querySelector("#closeOrderDetail")
        .addEventListener("click", () => {
            detailContainer.remove();
        });

    detailContainer
        .querySelector("#orderStatus")
        .addEventListener("change", async (event) => {
            const nuevoEstado = event.target.value;

            try {
                const response = await fetch(
                    `http://localhost:3000/api/pedidos/${pedido.id}/estado`,
                    {
                        method: "PATCH",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${localStorage.getItem("puntoDidotToken")}`
                        },
                        body: JSON.stringify({
                            estado: nuevoEstado
                        })
                    }
                );

                if (!response.ok) {
                    throw new Error(
                        "No se ha podido actualizar el estado"
                    );
                }

                console.log(
                    `Pedido #${pedido.id} actualizado a: ${nuevoEstado}`
                );
            } catch (error) {
                console.error(
                    "Error al actualizar el estado:",
                    error
                );
            }
        });

    detailContainer.hidden = false;

    document
        .getElementById("closeOrderDetail")
        .addEventListener("click", () => {
            detailContainer.hidden = true;
        });
}

function formatearFecha(fecha) {
    return new Date(fecha).toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    });
}

cargarPedidos();

document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-order-id]");

    if (!button) {
        return;
    }

    const pedidoId = button.dataset.orderId;

    try {
        const response = await fetch(
            `http://localhost:3000/api/pedidos/admin/${pedidoId}`,
            {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem("puntoDidotToken")}`
                }
            }
        );

        if (!response.ok) {
            throw new Error("No se ha podido obtener el pedido");
        }

        const pedido = await response.json();

        renderizarDetallePedido(pedido);
    } catch (error) {
        console.error("Error al obtener el pedido:", error);
    }
});
