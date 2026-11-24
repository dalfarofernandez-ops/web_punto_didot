import { initNavigation } from "./navigation.js";
import { initReveal } from "./reveal.js";
import { initHeroAnimation } from "./hero-animation.js";
import { initLogoAnimation } from "./logo-animation.js";
import { initGearsAnimation } from "./gears-animation.js";
import { initFilters } from "./filters.js";
import { initContactForm } from "./contact-form.js";
import { initFaq } from "./faq.js";
import { initNewsletter } from "./newsletter.js";
import { initCatalog } from "./catalog.js";


document.addEventListener("DOMContentLoaded", () => {

    initNavigation();

    initReveal();

    initHeroAnimation();

    initLogoAnimation();

    initGearsAnimation();

    initFilters();

    initContactForm();

    initFaq();

    initNewsletter();

    initCatalog();

});