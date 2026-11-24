document.addEventListener('DOMContentLoaded', async () => {

    const orderId = localStorage.getItem('puntoDidotOrderId');
    const token = localStorage.getItem('puntoDidotToken');

    if (!token || !orderId || !/^\d+$/.test(orderId)) {
        window.location.href = 'libreria.html';
        return;
    }

    try {

        const response = await fetch(
            `http://localhost:3000/api/pedidos/${orderId}`,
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

        document.getElementById('orderId').textContent =
            `#${pedido.id}`;

        document.getElementById('orderTotal').textContent =
            `${Number(pedido.total).toFixed(2)} €`;

        // Limpiar los datos temporales del pedido
        localStorage.removeItem('puntoDidotOrderId');
        localStorage.removeItem('puntoDidotOrderTotal');

    } catch (error) {

        console.error('Error al obtener el pedido:', error);

        alert('No se ha podido cargar la información del pedido.');

        window.location.href = 'libreria.html';

    }

});