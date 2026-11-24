/* ==========================================================================
   GEARS ANIMATION
   Animación continua de los engranajes (funcionamiento.html)
   ========================================================================== */

export function initGearsAnimation() {

    const container =
        document.getElementById("gearsAnim");

    if (!container) return;

    const frames = Array.from(
        container.querySelectorAll(".frame")
    );

    const total = frames.length;

    if (total === 0) return;

    let index = 0;
    let timer = null;
    let running = true;

    const FRAME_MS = 90;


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
       PREPARAR FRAMES
       ---------------------------------------------------------------------- */

    function prepareFrames() {

        frames.forEach((frame, frameIndex) => {

            if (frameIndex === 0) return;

            frame.loading = "eager";

        });

    }


    /* ----------------------------------------------------------------------
       ANIMACIÓN
       ---------------------------------------------------------------------- */

    function tick() {

        if (!running) return;

        showFrame(
            (index + 1) % total
        );

        timer = setTimeout(
            tick,
            FRAME_MS
        );

    }


    /* ----------------------------------------------------------------------
       CONTROL
       ---------------------------------------------------------------------- */

    function start() {

        if (timer) return;

        running = true;

        timer = setTimeout(
            tick,
            FRAME_MS
        );

    }


    function stop() {

        running = false;

        clearTimeout(timer);

        timer = null;

    }


    /* ----------------------------------------------------------------------
       VISIBILIDAD DE LA PESTAÑA
       ---------------------------------------------------------------------- */

    document.addEventListener(
        "visibilitychange",
        () => {

            if (document.hidden) {

                stop();

            } else {

                start();

            }

        }
    );


    /* ----------------------------------------------------------------------
       REDUCIR ANIMACIONES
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

    frames.forEach(frame => {
        frame.classList.remove("is-active");
    });

    frames[0].classList.add("is-active");

    prepareFrames();

    start();

}