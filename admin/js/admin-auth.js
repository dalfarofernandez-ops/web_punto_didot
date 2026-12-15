export function inicializarLogoutAdmin() {

    const boton = document.getElementById('adminLogout');

    if (!boton) {
        return;
    }

    boton.addEventListener('click', () => {

        boton.disabled = true;

        localStorage.removeItem('puntoDidotToken');
        localStorage.removeItem('puntoDidotUser');
        localStorage.removeItem('puntoDidotCart');

        window.location.replace('../index.html');

    });

}
