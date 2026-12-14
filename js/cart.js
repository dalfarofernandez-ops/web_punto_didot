const CART_KEY = 'puntoDidotCart';

export function usuarioClienteAutenticado() {
    const token = localStorage.getItem('puntoDidotToken');

    if (!token) {
        return false;
    }

    try {
        const usuario = JSON.parse(
            localStorage.getItem('puntoDidotUser') || 'null'
        );

        return usuario?.rol === 'cliente';
    } catch {
        return false;
    }
}


export function getCart() {

    const cart = localStorage.getItem(CART_KEY);

    if (!cart) {
        return [];
    }

    return JSON.parse(cart);
}


export function addToCart(libro) {

    if (!usuarioClienteAutenticado()) {
        return false;
    }

    const cart = getCart();

    const existingBook = cart.find(
        item => item.id === libro.id
    );

    if (existingBook) {

        existingBook.quantity += 1;

    } else {

        cart.push({
            id: libro.id,
            titulo: libro.titulo,
            precio: libro.precio,
            portada: libro.portada,
            stock: libro.stock,
            quantity: 1
        });

    }

    localStorage.setItem(
        CART_KEY,
        JSON.stringify(cart)
    );

    window.dispatchEvent(new Event("cart:updated"));

    return true;
}
