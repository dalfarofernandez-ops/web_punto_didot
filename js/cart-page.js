import { getCart } from './cart.js';

document.addEventListener('DOMContentLoaded', () => {
    renderCart();
});


function renderCart() {

    const cartContainer = document.getElementById('cartContainer');

    const cart = getCart();

    if (!cartContainer) {
        console.error('No se ha encontrado el contenedor del carrito');
        return;
    }

    if (cart.length === 0) {

        cartContainer.innerHTML = `
            <div class="cart-empty">
                <p>Tu carrito está vacío.</p>

                <a
                    href="libreria.html"
                    class="book-detail-button"
                >
                    Volver a la librería
                </a>
            </div>
        `;

        const emptyCartBackButton = cartContainer.querySelector(
            '.cart-empty .book-detail-button'
        );

        emptyCartBackButton?.remove();

        return;
    }

    cartContainer.innerHTML = '';

    let total = 0;

    cart.forEach(item => {

        const product = document.createElement('article');
        product.classList.add('cart-item');

        const precio = Number(item.precio) || 0;
        const cantidad = Number(item.quantity) || 0;
        const subtotal = precio * cantidad;

        total += subtotal;

        const stockRestante = Number(item.stock) - cantidad;

        let stockMessage = '';

        if (stockRestante === 0) {
            stockMessage = 'Has añadido todas las unidades disponibles';
        } else if (stockRestante === 1) {
            stockMessage = 'Última unidad disponible';
        } else if (stockRestante <= 3) {
            stockMessage = `Quedan ${stockRestante} unidades`;
        }

        // Contenedor de portada
        const coverContainer = document.createElement('div');
        coverContainer.classList.add('cart-item-cover');

        const coverImage = document.createElement('img');

        coverImage.src = `http://localhost:3000${String(item.portada ?? '')}`;
        coverImage.alt = `Portada de ${String(item.titulo ?? 'libro')}`;
        coverImage.loading = 'lazy';

        coverImage.onerror = () => {
            coverImage.alt = 'Portada no disponible';
        };

        coverContainer.appendChild(coverImage);

        // Información del libro
        const info = document.createElement('div');
        info.classList.add('cart-item-info');

        const title = document.createElement('h2');
        title.textContent = item.titulo ?? '';

        const price = document.createElement('p');
        price.textContent = `${precio.toFixed(2)} €`;

        // Controles de cantidad
        const quantityContainer = document.createElement('div');
        quantityContainer.classList.add('cart-quantity');

        const decreaseButton = document.createElement('button');
        decreaseButton.type = 'button';
        decreaseButton.classList.add('quantity-button');
        decreaseButton.dataset.action = 'decrease';
        decreaseButton.dataset.id = String(item.id);
        decreaseButton.textContent = '−';

        const quantityDisplay = document.createElement('span');
        quantityDisplay.textContent = String(cantidad);

        const increaseButton = document.createElement('button');
        increaseButton.type = 'button';
        increaseButton.classList.add('quantity-button');
        increaseButton.dataset.action = 'increase';
        increaseButton.dataset.id = String(item.id);
        increaseButton.textContent = '+';

        quantityContainer.append(
            decreaseButton,
            quantityDisplay,
            increaseButton
        );

        // Mensaje de stock
        if (stockMessage) {
            const stockParagraph = document.createElement('p');
            stockParagraph.classList.add('cart-stock-message');
            stockParagraph.textContent = stockMessage;
            info.appendChild(stockParagraph);
        }

        // Subtotal
        const subtotalElement = document.createElement('p');
        subtotalElement.classList.add('cart-item-subtotal');
        subtotalElement.textContent = `${subtotal.toFixed(2)} €`;

        // Botón eliminar
        const removeButton = document.createElement('button');
        removeButton.type = 'button';
        removeButton.classList.add('remove-button');
        removeButton.dataset.id = String(item.id);
        removeButton.textContent = 'Eliminar';

        info.append(
            title,
            price,
            quantityContainer,
            subtotalElement,
            removeButton
        );

        product.append(coverContainer, info);

        cartContainer.appendChild(product);

    });

    // Total del carrito
    const totalElement = document.createElement('div');
    totalElement.classList.add('cart-total');

    const totalLabel = document.createElement('span');
    totalLabel.textContent = 'Total:';

    const totalPrice = document.createElement('span');
    totalPrice.textContent = `${total.toFixed(2)} €`;

    totalElement.append(totalLabel, totalPrice);
    cartContainer.appendChild(totalElement);

    // Botón de checkout
    const checkoutButton = document.createElement('a');

    checkoutButton.href = 'checkout.html';
    checkoutButton.classList.add('checkout-button');
    checkoutButton.textContent = 'Tramitar pedido';

    cartContainer.appendChild(checkoutButton);

    addQuantityEvents();
    addRemoveEvents();

}


function addQuantityEvents() {

    const buttons = document.querySelectorAll('.quantity-button');

    buttons.forEach(button => {

        button.addEventListener('click', () => {

            const id = Number(button.dataset.id);
            const action = button.dataset.action;

            const cart = getCart();

            const item = cart.find(product => Number(product.id) === id);

            if (!item) {
                return;
            }

            if (action === 'increase') {

                if (item.quantity < item.stock) {
                    item.quantity += 1;
                } else {
                    alert(
                        `No hay más unidades disponibles de "${item.titulo}".`
                    );
                    return;
                }

            }

            if (action === 'decrease') {

                if (item.quantity > 1) {
                    item.quantity -= 1;
                } else {

                    const newCart = cart.filter(
                        product => Number(product.id) !== id
                    );

                    localStorage.setItem(
                        'puntoDidotCart',
                        JSON.stringify(newCart)
                    );

                    renderCart();
                    return;
                }

            }

            localStorage.setItem(
                'puntoDidotCart',
                JSON.stringify(cart)
            );

            renderCart();

        });

    });

}


function addRemoveEvents() {

    const buttons = document.querySelectorAll('.remove-button');

    buttons.forEach(button => {

        button.addEventListener('click', () => {

            const id = Number(button.dataset.id);

            const cart = getCart();

            const newCart = cart.filter(
                item => Number(item.id) !== id
            );

            localStorage.setItem(
                'puntoDidotCart',
                JSON.stringify(newCart)
            );

            renderCart();

        });

    });

}
