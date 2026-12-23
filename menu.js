// The button that makes the menu on the left slim or wide. Runs in the head, so the page never jumps while it loads.
(() => {
    const KEY = "dhive.menu";
    const root = document.documentElement;
    const roomy = window.matchMedia("(min-width: 1281px)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const isWide = () => root.classList.contains("menu-wide");

    function set(wide) {
        root.classList.toggle("menu-wide", wide);
        document.getElementById("menuToggle")?.setAttribute("aria-expanded", wide);
    }

    function change(wide) {
        if (!document.startViewTransition || reducedMotion.matches) {
            set(wide);
            return;
        }
        document.startViewTransition(() => set(wide)).ready.catch(() => {}); // a hidden tab skips the motion
    }

    // On a small window the wide menu lies over the page, so it always starts slim there.
    function start() {
        let saved = "";
        try {
            saved = localStorage.getItem(KEY);
        } catch {
            // Blocked storage only means the choice is not remembered.
        }
        set(roomy.matches && saved !== "slim");
    }

    start();
    document.addEventListener("DOMContentLoaded", () => set(isWide()));
    roomy.addEventListener("change", start);

    document.addEventListener("click", ({ target }) => {
        if (target.closest("#menuToggle")) {
            const wide = !isWide();
            change(wide);
            if (!roomy.matches) return;
            try {
                localStorage.setItem(KEY, wide ? "wide" : "slim");
            } catch {
                // See above.
            }
        } else if (!roomy.matches && isWide() && (!target.closest(".site-bar") || target.closest(".nav-item"))) {
            change(false);
        }
    });
    document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || roomy.matches || !isWide() || document.querySelector("dialog[open], :popover-open")) return;
        change(false);
        document.getElementById("menuToggle").focus();
    });
})();
