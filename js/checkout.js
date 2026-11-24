import { getCart } from './cart.js';

document.addEventListener('DOMContentLoaded', () => {

    const form =
        document.getElementById('checkoutForm');

    const cart =
        getCart();

    const token = localStorage.getItem('puntoDidotToken');

    if (!token) {
        alert('Debes iniciar sesión para tramitar el pedido.');
        window.location.href = 'login.html';
        return;
    }

    if (cart.length === 0) {

        alert('Tu carrito está vacío.');

        window.location.href = 'carrito.html';

        return;
    }

    form.addEventListener('submit', async event => {

        event.preventDefault();

        const submitButton = form.querySelector('button[type="submit"]');

        submitButton.disabled = true;
        submitButton.textContent = 'Procesando pedido...';

        const formData =
            new FormData(form);

        const customer = {
            nombre: formData.get('nombre'),
            apellidos: formData.get('apellidos'),
            email: formData.get('email'),
            direccion: formData.get('direccion'),
            ciudad: formData.get('ciudad'),
            codigoPostal: formData.get('codigoPostal')
        };

        try {

            const response = await fetch(
                'http://localhost:3000/api/pedidos',
                {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${localStorage.getItem('puntoDidotToken')}`
                    },

                    body: JSON.stringify({
                        carrito: cart,
                        direccion: customer.direccion,
                        ciudad: customer.ciudad,
                        codigoPostal: customer.codigoPostal
                    })
                }
            );

            if (!response.ok) {
                throw new Error(
                    'No se ha podido enviar el pedido'
                );
            }

            const data =
                await response.json();

            localStorage.removeItem('puntoDidotCart');

            localStorage.setItem(
                'puntoDidotOrderId',
                data.pedidoId
            );

            localStorage.setItem(
                'puntoDidotOrderTotal',
                data.total
            );

            console.log(
                'Respuesta del servidor:',
                data
            );

            window.location.href =
                'confirmacion-pedido.html';

        } catch (error) {

            console.error(
                'Error al enviar el pedido:',
                error
            );

            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = 'Confirmar pedido';
            }

            alert(
                'No se ha podido enviar el pedido.'
            );

        }

    });

});