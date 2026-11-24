/* ==========================================================================
LOGO ANIMATION
Animación de frames del hero
========================================================================== */

export function initLogoAnimation() {

    const container = document.getElementById("logoAnim");

    if (!container) return;

    const frames = Array.from(
        container.querySelectorAll(".frame")
    );

    const total = frames.length;

    if (total === 0) return;


    /* ----------------------------------------------------------------------
    CONFIGURACIÓN
    ---------------------------------------------------------------------- */

    let index = 0;
    let direction = 1;
    let timer = null;
    let running = true;

    const FRAME_MS = 90;

    const PAUSE_END_MS = 1800;
    const PAUSE_START_MS = 1000;

    /*
    Modos disponibles:

    - loop
    - pingpong

    Si no indicamos nada, utilizamos pingpong.
    */

    const animationType =
        container.dataset.animation || "pingpong";


    /* ----------------------------------------------------------------------
    PRELOAD DE FRAMES
    ---------------------------------------------------------------------- */

    function preloadFrames() {

        return Promise.all(

            frames.map((frame) => {

                /*
                Si ya está cargado, no necesitamos volver a cargarlo.
                */

                if (
                    frame.complete &&
                    frame.naturalWidth > 0
                ) {

                    return frame.decode
                        ? frame.decode().catch(() => {})
                        : Promise.resolve();

                }


                /*
                Forzamos la carga.
                */

                frame.loading = "eager";


                return new Promise((resolve) => {

                    frame.addEventListener(
                        "load",
                        () => resolve(),
                        { once: true }
                    );

                    frame.addEventListener(
                        "error",
                        () => resolve(),
                        { once: true }
                    );

                });

            })

        );

    }


    /* ----------------------------------------------------------------------
    MOSTRAR FRAME
    ---------------------------------------------------------------------- */

    function showFrame(next) {

        frames[index].classList.remove("is-active");

        index = next;

        frames[index].classList.add("is-active");

    }


    /* ----------------------------------------------------------------------
    PROGRAMAR SIGUIENTE PASO
    ---------------------------------------------------------------------- */

    function schedule(callback, delay) {

        clearTimeout(timer);

        timer = setTimeout(() => {

            timer = null;

            callback();

        }, delay);

    }


    /* ----------------------------------------------------------------------
    LOOP CONTINUO
    ---------------------------------------------------------------------- */

    function tickLoop() {

        if (!running) return;


        const next = index + 1;


        /*
        Último frame → primer frame.
        No hay pausa ni reproducción hacia atrás.
        */

        if (next >= total) {

            showFrame(0);

            schedule(tickLoop, FRAME_MS);

            return;

        }


        showFrame(next);

        schedule(tickLoop, FRAME_MS);

    }


    /* ----------------------------------------------------------------------
    PING-PONG
    ---------------------------------------------------------------------- */

    function tickPingPong() {

        if (!running) return;


        const next = index + direction;


        /*
        Último frame.
        */

        if (next >= total) {

            schedule(() => {

                direction = -1;

                tickPingPong();

            }, PAUSE_END_MS);

            return;

        }


        /*
        Primer frame.
        */

        if (next < 0) {

            schedule(() => {

                direction = 1;

                tickPingPong();

            }, PAUSE_START_MS);

            return;

        }


        showFrame(next);

        schedule(tickPingPong, FRAME_MS);

    }


    /* ----------------------------------------------------------------------
    INICIAR
    ---------------------------------------------------------------------- */

    function start() {

        if (running && timer) return;

        running = true;


        if (animationType === "loop") {

            schedule(tickLoop, FRAME_MS);

        } else {

            schedule(tickPingPong, FRAME_MS);

        }

    }


    /* ----------------------------------------------------------------------
    DETENER
    ---------------------------------------------------------------------- */

    function stop() {

        running = false;

        clearTimeout(timer);

        timer = null;

    }


    /* ----------------------------------------------------------------------
    VISIBILIDAD
    ---------------------------------------------------------------------- */

    document.addEventListener("visibilitychange", () => {

        if (document.hidden) {

            stop();

        } else {

            start();

        }

    });


    /* ----------------------------------------------------------------------
    REDUCED MOTION
    ---------------------------------------------------------------------- */

    const prefersReduced =
        window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;


    if (prefersReduced) {

        showFrame(total - 1);

        return;

    }


    /* ----------------------------------------------------------------------
    INICIO
    ---------------------------------------------------------------------- */

    preloadFrames().then(() => {

        index = 0;

        direction = 1;


        frames.forEach((frame) => {

            frame.classList.remove("is-active");

        });


        frames[0].classList.add("is-active");


        start();

    });

}