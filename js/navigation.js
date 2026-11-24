/* ==========================================================================
   NAVEGACIÓN
   Header fijo y menú móvil
   ========================================================================== */

export function initNavigation() {

    const navbar = document.getElementById("navbar");
    const menuBtn = document.getElementById("menuBtn");
    const mobileMenu = document.getElementById("mobileMenu");

    if (!navbar) return;

    /* ----------------------------------------------------------------------
       HEADER AL HACER SCROLL
       ---------------------------------------------------------------------- */

    function updateNavbar() {
        navbar.classList.toggle(
            "scrolled",
            window.scrollY > 40
        );
    }

    updateNavbar();

    window.addEventListener(
        "scroll",
        updateNavbar,
        { passive: true }
    );

    /* ----------------------------------------------------------------------
       MENÚ MÓVIL
       ---------------------------------------------------------------------- */

    if (!menuBtn || !mobileMenu) return;

    function closeMobileMenu() {
        mobileMenu.classList.remove("open");
        document.body.classList.remove("menu-open");

        menuBtn.setAttribute("aria-expanded", "false");
        menuBtn.setAttribute("aria-label", "Abrir menú");
    }

    function toggleMobileMenu() {
        const open = mobileMenu.classList.toggle("open");

        document.body.classList.toggle("menu-open", open);

        menuBtn.setAttribute("aria-expanded", String(open));
        menuBtn.setAttribute(
            "aria-label",
            open ? "Cerrar menú" : "Abrir menú"
        );
    }

    menuBtn.addEventListener("click", toggleMobileMenu);

    window.addEventListener("resize", () => {
        if (
            window.innerWidth > 1024 &&
            mobileMenu.classList.contains("open")
        ) {
            closeMobileMenu();
        }
    });

    /* ----------------------------------------------------------------------
       CERRAR AL SELECCIONAR UNA OPCIÓN
       ---------------------------------------------------------------------- */

    const menuLinks = mobileMenu.querySelectorAll("a");

    menuLinks.forEach(link => {
        link.addEventListener("click", closeMobileMenu);
    });

    /* ----------------------------------------------------------------------
       CERRAR CON ESCAPE
       ---------------------------------------------------------------------- */

    document.addEventListener("keydown", event => {

        if (
            event.key === "Escape" &&
            mobileMenu.classList.contains("open")
        ) {
            closeMobileMenu();
            menuBtn.focus();
        }

    });

    /* ----------------------------------------------------------------------
       FUNCIÓN GLOBAL PARA CERRAR EL MENÚ
       ---------------------------------------------------------------------- */

    window.closeMobile = closeMobileMenu;

    initUserNavigation();

}


/* ==========================================================================
   NAVEGACIÓN DEL USUARIO
   ========================================================================== */

async function initUserNavigation() {

    const userNav = document.getElementById("userNav");
    const mobileUserNav = document.getElementById("mobileUserNav");

    const token = localStorage.getItem("puntoDidotToken");

    let user = null;
    let sesionActiva = false;

    /* ----------------------------------------------------------------------
       VERIFICAR SESIÓN CON EL BACKEND
       ---------------------------------------------------------------------- */

    if (token) {

        try {

            const response = await fetch(
                "http://localhost:3000/api/usuarios/perfil",
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (response.ok) {

                const data = await response.json();

                user = data.usuario;
                sesionActiva = Boolean(user);

                if (sesionActiva) {
                    localStorage.setItem(
                        "puntoDidotUser",
                        JSON.stringify(user)
                    );
                }

            } else if (
                response.status === 401 ||
                response.status === 403 ||
                response.status === 404
            ) {

                localStorage.removeItem("puntoDidotToken");
                localStorage.removeItem("puntoDidotUser");

            }

        } catch (error) {

            console.error(
                "No se ha podido verificar la sesión:",
                error
            );

            // Si el backend no está disponible,
            // no damos por verificada la sesión.
            sesionActiva = false;
            user = null;

        }

    } else {

        localStorage.removeItem("puntoDidotUser");

    }

    /* ----------------------------------------------------------------------
       MENÚ DE ESCRITORIO
       ---------------------------------------------------------------------- */

    if (userNav) {

        userNav.replaceChildren();

        if (sesionActiva) {

            const dropdown = document.createElement("div");
            dropdown.classList.add("user-dropdown");

            const toggle = document.createElement("button");
            toggle.type = "button";
            toggle.classList.add("user-dropdown-toggle");
            toggle.id = "userDropdownToggle";
            toggle.setAttribute("aria-expanded", "false");
            toggle.setAttribute("aria-controls", "userDropdownMenu");
            toggle.textContent = "Usuario";

            const arrow = document.createElement("span");
            arrow.setAttribute("aria-hidden", "true");
            arrow.textContent = "▾";

            toggle.appendChild(arrow);

            const menu = document.createElement("div");
            menu.classList.add("user-dropdown-menu");
            menu.id = "userDropdownMenu";
            menu.hidden = true;

            const profileLink = document.createElement("a");
            profileLink.href = "perfil.html";
            profileLink.textContent = "Mi perfil";

            const ordersLink = document.createElement("a");
            ordersLink.href = "mis-pedidos.html";
            ordersLink.textContent = "Mis pedidos";

            menu.appendChild(profileLink);
            menu.appendChild(ordersLink);

            // Enlace de administración solo para administradores
            if (user?.rol === "admin") {

                const adminLink = document.createElement("a");
                adminLink.href = "admin/index.html";
                adminLink.textContent = "Administración";

                menu.appendChild(adminLink);

            }

            const logoutButton = document.createElement("button");
            logoutButton.type = "button";
            logoutButton.id = "logoutButton";
            logoutButton.classList.add("nav-logout");
            logoutButton.textContent = "Cerrar sesión";

            menu.appendChild(logoutButton);

            dropdown.appendChild(toggle);
            dropdown.appendChild(menu);

            userNav.appendChild(dropdown);

        } else {

            const loginLink = document.createElement("a");
            loginLink.href = "login.html";
            loginLink.textContent = "Iniciar sesión";

            userNav.appendChild(loginLink);

        }

    }

    /* ----------------------------------------------------------------------
       MENÚ MÓVIL DEL USUARIO
       ---------------------------------------------------------------------- */

    if (mobileUserNav) {

        mobileUserNav.replaceChildren();

        if (sesionActiva) {

            const profileLink = document.createElement("a");
            profileLink.href = "perfil.html";
            profileLink.textContent = "Mi perfil";

            const ordersLink = document.createElement("a");
            ordersLink.href = "mis-pedidos.html";
            ordersLink.textContent = "Mis pedidos";

            mobileUserNav.appendChild(profileLink);
            mobileUserNav.appendChild(ordersLink);

            if (user?.rol === "admin") {

                const adminLink = document.createElement("a");
                adminLink.href = "admin/index.html";
                adminLink.textContent = "Administración";

                mobileUserNav.appendChild(adminLink);

            }

            const mobileLogoutButton = document.createElement("button");
            mobileLogoutButton.type = "button";
            mobileLogoutButton.id = "mobileLogoutButton";
            mobileLogoutButton.classList.add("nav-logout");
            mobileLogoutButton.textContent = "Cerrar sesión";

            mobileUserNav.appendChild(mobileLogoutButton);

        } else {

            const loginLink = document.createElement("a");
            loginLink.href = "login.html";
            loginLink.textContent = "Iniciar sesión";

            const registerLink = document.createElement("a");
            registerLink.href = "registro.html";
            registerLink.textContent = "Crear cuenta";

            mobileUserNav.appendChild(loginLink);
            mobileUserNav.appendChild(registerLink);

        }

        // Cerrar el menú al pulsar cualquier enlace
        mobileUserNav.querySelectorAll("a").forEach(link => {
            link.addEventListener("click", () => {
                if (typeof window.closeMobile === "function") {
                    window.closeMobile();
                }
            });
        });

    }

    /* ----------------------------------------------------------------------
       DESPLEGABLE DE USUARIO
       ---------------------------------------------------------------------- */

    const dropdownToggle =
        document.getElementById("userDropdownToggle");

    const dropdownMenu =
        document.getElementById("userDropdownMenu");

    if (dropdownToggle && dropdownMenu) {

        dropdownToggle.addEventListener("click", () => {

            const abierto =
                dropdownToggle.getAttribute("aria-expanded") === "true";

            dropdownToggle.setAttribute(
                "aria-expanded",
                String(!abierto)
            );

            dropdownMenu.hidden = abierto;

        });

        document.addEventListener("click", event => {

            if (!event.target.closest(".user-dropdown")) {

                dropdownMenu.hidden = true;

                dropdownToggle.setAttribute(
                    "aria-expanded",
                    "false"
                );

            }

        });

        document.addEventListener("keydown", event => {

            if (event.key === "Escape") {

                dropdownMenu.hidden = true;

                dropdownToggle.setAttribute(
                    "aria-expanded",
                    "false"
                );

                dropdownToggle.focus();

            }

        });

    }

    /* ----------------------------------------------------------------------
       CERRAR SESIÓN
       ---------------------------------------------------------------------- */

    function cerrarSesion(event) {

        event.preventDefault();

        localStorage.removeItem("puntoDidotToken");
        localStorage.removeItem("puntoDidotUser");

        window.location.href = "index.html";

    }

    const logoutButton =
        document.getElementById("logoutButton");

    const mobileLogoutButton =
        document.getElementById("mobileLogoutButton");

    if (logoutButton) {
        logoutButton.addEventListener("click", cerrarSesion);
    }

    if (mobileLogoutButton) {
        mobileLogoutButton.addEventListener("click", cerrarSesion);
    }

}