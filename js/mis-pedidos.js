document.addEventListener('DOMContentLoaded', () => {

    const ordersContainer = document.getElementById('ordersContainer');

    const token = localStorage.getItem('puntoDidotToken');

    if (!token) {
        alert('Debes iniciar sesión para consultar tus pedidos.');
        window.location.href = 'login.html';
        return;
    }

    cargarPedidos(ordersContainer);

});


async function cargarPedidos(container) {

    try {

        const token = localStorage.getItem('puntoDidotToken');

        const response = await fetch(
            'http://localhost:3000/api/pedidos',
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {
            throw new Error('No se han podido obtener los pedidos');
        }

        const pedidos = await response.json();

        if (!Array.isArray(pedidos)) {
            throw new Error('La respuesta del servidor no es válida');
        }

        if (pedidos.length === 0) {

            container.innerHTML = `
                <div class="orders-empty">
                    <p>Todavía no has realizado ningún pedido.</p>
                    <a href="libreria.html" class="book-detail-button">
                        Explorar la librería
                    </a>
                </div>
            `;

            return;
        }

        container.innerHTML = '';

        pedidos.forEach(pedido => {

            const order = document.createElement('article');
            order.classList.add('order-card');

            const header = document.createElement('div');
            header.classList.add('order-card-header');

            const title = document.createElement('h2');
            title.textContent = `Pedido #${pedido.id}`;

            const status = document.createElement('span');
            status.classList.add('order-status');
            status.textContent = pedido.estado;

            header.appendChild(title);
            header.appendChild(status);

            const info = document.createElement('div');
            info.classList.add('order-card-info');

            const dateParagraph = document.createElement('p');

            const dateLabel = document.createElement('strong');
            dateLabel.textContent = 'Fecha: ';

            const dateValue = document.createTextNode(
                new Date(pedido.fecha_pedido).toLocaleDateString('es-ES')
            );

            dateParagraph.appendChild(dateLabel);
            dateParagraph.appendChild(dateValue);

            const totalParagraph = document.createElement('p');

            const totalLabel = document.createElement('strong');
            totalLabel.textContent = 'Total: ';

            const totalValue = document.createTextNode(
                `${Number(pedido.total).toFixed(2)} €`
            );

            totalParagraph.appendChild(totalLabel);
            totalParagraph.appendChild(totalValue);

            info.appendChild(dateParagraph);
            info.appendChild(totalParagraph);

            const detailLink = document.createElement('a');
            detailLink.classList.add('order-detail-button');
            detailLink.textContent = 'Ver detalle';

            const pedidoId = Number(pedido.id);

            if (Number.isInteger(pedidoId) && pedidoId > 0) {
                detailLink.href = `detalle-pedido.html?id=${pedidoId}`;
            } else {
                detailLink.textContent = 'Pedido no disponible';
            }

            order.appendChild(header);
            order.appendChild(info);
            order.appendChild(detailLink);

            container.appendChild(order);

        });

    } catch (error) {

        console.error('Error al cargar los pedidos:', error);

        container.innerHTML = `
            <p class="orders-error">
                No se han podido cargar tus pedidos.
            </p>
        `;

    }

}

// Comprobar la sesión al regresar con el botón Atrás
window.addEventListener('pageshow', (event) => {

    if (!event.persisted) {
        return;
    }

    const token = localStorage.getItem('puntoDidotToken');

    if (!token) {

        const ordersContainer = document.getElementById('ordersContainer');

        if (ordersContainer) {
            ordersContainer.replaceChildren();
        }

        window.location.replace('login.html');
    }

});