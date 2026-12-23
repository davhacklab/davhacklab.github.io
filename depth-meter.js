// The Depth Meter: a level as a dive through the four ocean zones. Students see it in their profile,
// teachers beside the details of a student. Its look is in dashboard.css.
import { DEPTH_ZONES, formatMetres } from "./course-content.js";

const DEEPEST = 6000;
// All four zones are drawn equally tall, so the first metres already show. `share` runs from 0 (surface) to 1 (bottom).
const ZONE_STARTS = [...DEPTH_ZONES.map((zone) => zone.from), DEEPEST];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function toShare(metres) {
    const at = DEPTH_ZONES.findLastIndex((zone) => metres >= zone.from);
    return (at + Math.min(1, (metres - ZONE_STARTS[at]) / (ZONE_STARTS[at + 1] - ZONE_STARTS[at]))) / 4;
}

function toMetres(share) {
    const at = Math.min(3, Math.floor(share * 4));
    return ZONE_STARTS[at] + (share * 4 - at) * (ZONE_STARTS[at + 1] - ZONE_STARTS[at]);
}

// Fills `place`, which lies in a window, and returns dive(metres). Call it once the window is open.
export function createDepthMeter(place) {
    place.classList.add("depth");
    place.innerHTML = `
        <svg class="depth-surface" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 22C40 10 78 8 118 18S200 34 244 22 322 6 360 16 390 24 400 22V40H0Z" /><path d="M0 22C40 10 78 8 118 18S200 34 244 22 322 6 360 16 390 24 400 22" /></svg>
        <div class="depth-water">
            <ol class="depth-zones">${DEPTH_ZONES.map(({ from, name, level }) => `<li>${from ? `<span>${formatMetres(from)}</span>` : ""}<strong>${name}</strong>${level}</li>`).join("")}</ol>
            <div class="depth-trail"></div>
            <div class="depth-marker">
                <p></p>
                <img src="images/dhive/mark.svg" alt="" width="64" height="21" />
            </div>
        </div>`;
    const water = place.querySelector(".depth-water");
    const number = place.querySelector(".depth-marker p");
    const zones = [...place.querySelectorAll(".depth-zones li")];
    let current = 0;

    function draw(share, metres) {
        water.style.setProperty("--at", `${share * 100}%`);
        water.classList.toggle("is-deep", share > 0.85);
        number.textContent = formatMetres(metres);
        zones.forEach((zone, index) => zone.classList.toggle("is-reached", metres >= DEPTH_ZONES[index].from));
    }

    return function dive(metres) {
        const end = toShare(metres);
        current += 1;
        if (reducedMotion.matches || document.hidden) {
            draw(end, metres);
            return;
        }
        const own = current;
        const length = 900 + end * 1100;
        const start = performance.now();
        const step = (now) => {
            const part = Math.min(1, Math.max(0, now - start) / length);
            const share = end * (1 - (1 - part) ** 4);
            draw(share, part === 1 ? metres : Math.min(metres, Math.round(toMetres(share))));
            if (part < 1 && own === current && place.closest("dialog").open) window.requestAnimationFrame(step);
        };
        step(start);
    };
}
