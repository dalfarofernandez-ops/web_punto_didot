/* ==========================================================================
HERO ANIMATION
========================================================================== */

export function initHeroAnimation() {

    const container = document.getElementById("heroAnim");

    if (!container) return;

    const frames = [...container.querySelectorAll(".frame")];

    if (!frames.length) return;


    /* ----------------------------------------------------------------------
    CONFIGURACIÓN
    ---------------------------------------------------------------------- */

    let index = 0;
    let direction = 1;
    let timer = null;
    let running = true;

    const FRAME_MS = 130;

    const PAUSE_END_MS = 1400;
    const PAUSE_START_MS = 900;

    const animationType =
        container.dataset.animation || "pingpong";


    /* ----------------------------------------------------------------------
    MOSTRAR FRAME
    ---------------------------------------------------------------------- */

    function showFrame(next) {

        if (!frames[next]) return;

        frames[index].classList.remove("is-active");

        index = next;

        frames[index].classList.add("is-active");

    }


    /* ----------------------------------------------------------------------
    CARGAR FRAMES
    ---------------------------------------------------------------------- */

    function preloadFrames() {

        frames.forEach((frame, frameIndex) => {

            if (frameIndex === 0) return;

            frame.loading = "eager";

        });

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
    LOOP
    ---------------------------------------------------------------------- */

    function tickLoop() {

        if (!running) return;

        const next = index + 1;


        if (next >= frames.length) {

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


        if (next >= frames.length) {

            schedule(() => {

                direction = -1;

                tickPingPong();

            }, PAUSE_END_MS);

            return;

        }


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

        if (timer) return;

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

    if (
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {

        showFrame(frames.length - 1);

        return;

    }


    /* ----------------------------------------------------------------------
    INICIO INMEDIATO
    ---------------------------------------------------------------------- */

    frames.forEach((frame) => {

        frame.classList.remove("is-active");

    });

    frames[0].classList.add("is-active");


    /*
    El primer frame ya está visible.
    Ahora dejamos que el navegador vaya cargando
    el resto de imágenes.
    */

    preloadFrames();


    /*
    Empezamos la animación.
    */

    start();

}