// Small UI effects shared by the main pages:
// - typewriter greeting on the about page
// - cards fade in when they scroll into view

(function () {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // ------------------------------------------------ typewriter greeting
    const greeting = document.querySelector("#aboutme-text-container > div:nth-child(1)");
    if (greeting && !reducedMotion) {
        const words = ["Hello", "Hallo", "Hi there", "Servus"];
        let word = 0;
        let chars = words[0].length;
        let deleting = true;

        greeting.classList.add("typewriter");
        greeting.textContent = words[0];

        const tick = () => {
            const current = words[word];
            greeting.textContent = current.slice(0, chars);
            let delay = deleting ? 70 : 140;

            if (deleting) {
                chars--;
                if (chars < 0) {
                    deleting = false;
                    word = (word + 1) % words.length;
                    chars = 0;
                    delay = 400;
                }
            } else {
                chars++;
                if (chars > words[word].length) {
                    deleting = true;
                    chars = words[word].length;
                    delay = 2600;
                }
            }
            setTimeout(tick, delay);
        };
        setTimeout(tick, 3000);
    }

    // ------------------------------------------------ reveal on scroll
    const selectors = [
        "#aboutme-card",
        "#aboutme-text-container > div:not(:first-child)",
        "#cv-header-container",
        ".cv-header",
        ".cv-card",
        ".project-card",
    ];
    if (reducedMotion || !("IntersectionObserver" in window)) return;

    // only animate elements below the fold, so content visible on load
    // never waits for an animation
    const elements = [...document.querySelectorAll(selectors.join(","))]
        .filter((el) => el.getBoundingClientRect().top > window.innerHeight);

    elements.forEach((el, i) => {
        el.classList.add("reveal");
        el.style.transitionDelay = (i % 2) * 100 + "ms";
    });

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                const el = entry.target;
                el.classList.add("revealed");
                // drop the stagger delay afterwards, so hover effects react instantly
                el.addEventListener("transitionend", () => { el.style.transitionDelay = ""; }, { once: true });
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });

    elements.forEach((el) => observer.observe(el));
})();
