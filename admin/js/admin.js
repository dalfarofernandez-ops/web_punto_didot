document.addEventListener('DOMContentLoaded', () => {

    cargarEstadisticas();

    const adminLogout = document.getElementById('adminLogout');

    if (adminLogout) {
        adminLogout.addEventListener('click', () => {

            localStorage.removeItem('puntoDidotToken');
            localStorage.removeItem('puntoDidotUser');

            window.location.href = '../index.html';

        });
    }

});

async function cargarEstadisticas() {

    try {

        const [
            librosResponse,
            usuariosResponse,
            pedidosResponse
        ] = await Promise.all([

            fetch('http://localhost:3000/api/libros'),

            fetch('http://localhost:3000/api/usuarios', {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem('puntoDidotToken')}`
                }
            }),

            fetch('http://localhost:3000/api/pedidos/admin', {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem('puntoDidotToken')}`
                }
            })

        ]);

        if (
            !librosResponse.ok ||
            !usuariosResponse.ok ||
            !pedidosResponse.ok
        ) {
            throw new Error(
                'No se han podido obtener las estadísticas'
            );
        }

        const libros =
            await librosResponse.json();

        const usuarios =
            await usuariosResponse.json();

        const pedidos =
            await pedidosResponse.json();

        document.getElementById('totalBooks').textContent =
            libros.length;

        document.getElementById('totalUsers').textContent =
            usuarios.length;

        document.getElementById('totalOrders').textContent =
            pedidos.length;

    } catch (error) {

        console.error(
            'Error al cargar las estadísticas:',
            error
        );

    }

}