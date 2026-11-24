document.addEventListener('DOMContentLoaded', () => {

    const params = new URLSearchParams(window.location.search);
    const pedidoId = params.get('id');
    const container = document.getElementById('orderDetailContainer');
    const token = localStorage.getItem('puntoDidotToken');

    if (!token) {
        alert('Debes iniciar sesión para consultar tus pedidos.');
        window.location.href = 'login.html';
        return;
    }

    if (!pedidoId || !/^\d+$/.test(pedidoId)) {
        container.innerHTML = `
            <p class="orders-error">
                No se ha indicado un pedido válido.
            </p>
        `;
        return;
    }

    cargarPedido(pedidoId, container);

});


async function cargarPedido(id, container) {

    try {

        const token = localStorage.getItem('puntoDidotToken');

        const response = await fetch(
            `http://localhost:3000/api/pedidos/${id}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {
            throw new Error('No se ha podido obtener el pedido');
        }

        const pedido = await response.json();

        const fecha = new Date(pedido.fecha_pedido)
            .toLocaleDateString('es-ES');

        container.innerHTML = '';

        // Resumen del pedido
        const summary = document.createElement('div');
        summary.classList.add('order-detail-summary');

        const summaryHeader = document.createElement('div');

        const orderTitle = document.createElement('h2');
        orderTitle.textContent = `Pedido #${pedido.id}`;

        const status = document.createElement('span');
        status.classList.add('order-status');
        status.textContent = pedido.estado;

        summaryHeader.appendChild(orderTitle);
        summaryHeader.appendChild(status);

        const dateParagraph = document.createElement('p');

        const dateLabel = document.createElement('strong');
        dateLabel.textContent = 'Fecha: ';

        dateParagraph.appendChild(dateLabel);
        dateParagraph.appendChild(
            document.createTextNode(fecha)
        );

        // Dirección de envío
        const shipping = document.createElement('div');
        shipping.classList.add('order-detail-shipping');

        const shippingTitle = document.createElement('h3');
        shippingTitle.textContent = 'Dirección de envío';

        const address = document.createElement('p');
        address.textContent = pedido.direccion;

        const city = document.createElement('p');
        city.textContent = `${pedido.codigo_postal} · ${pedido.ciudad}`;

        shipping.appendChild(shippingTitle);
        shipping.appendChild(address);
        shipping.appendChild(city);

        summary.appendChild(summaryHeader);
        summary.appendChild(dateParagraph);
        summary.appendChild(shipping);

        container.appendChild(summary);

        // Libros del pedido
        const itemsContainer = document.createElement('div');
        itemsContainer.classList.add('order-detail-items');

        pedido.libros.forEach(libro => {

            const subtotal =
                Number(libro.precio_unitario) * libro.cantidad;

            const article = document.createElement('article');
            article.classList.add('order-detail-item');

            // Portada
            const coverContainer = document.createElement('div');
            coverContainer.classList.add('order-detail-cover');

            const cover = document.createElement('img');

            cover.src = `http://localhost:3000${libro.portada}`;
            cover.alt = `Portada de ${libro.titulo}`;

            coverContainer.appendChild(cover);

            // Información del libro
            const info = document.createElement('div');
            info.classList.add('order-detail-info');

            const title = document.createElement('h2');
            title.textContent = libro.titulo;

            const quantity = document.createElement('p');
            quantity.textContent = `Cantidad: ${libro.cantidad}`;

            const price = document.createElement('p');
            price.textContent =
                `Precio unitario: ${Number(libro.precio_unitario).toFixed(2)} €`;

            const subtotalElement = document.createElement('p');
            subtotalElement.classList.add('order-detail-subtotal');
            subtotalElement.textContent =
                `Subtotal: ${subtotal.toFixed(2)} €`;

            info.appendChild(title);
            info.appendChild(quantity);
            info.appendChild(price);
            info.appendChild(subtotalElement);

            article.appendChild(coverContainer);
            article.appendChild(info);

            itemsContainer.appendChild(article);

        });

        container.appendChild(itemsContainer);

        // Total del pedido
        const totalContainer = document.createElement('div');
        totalContainer.classList.add('order-detail-total');

        const totalLabel = document.createElement('span');
        totalLabel.textContent = 'Total del pedido';

        const totalValue = document.createElement('strong');
        totalValue.textContent =
            `${Number(pedido.total).toFixed(2)} €`;

        totalContainer.appendChild(totalLabel);
        totalContainer.appendChild(totalValue);

        container.appendChild(totalContainer);

    } catch (error) {

        console.error('Error al cargar el pedido:', error);

        container.innerHTML = `
            <p class="orders-error">
                No se ha podido cargar el pedido.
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

        const container = document.getElementById('orderDetailContainer');

        if (container) {
            container.replaceChildren();
        }

        window.location.replace('login.html');
    }

});