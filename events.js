import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { CONTENT_PATHS, DEFAULT_EVENTS, auth, escapeHtml, safeUrl, watchContent } from "./portal-data.js";
import { getDayKey, getSessions } from "./home-items.js";
import { renderAgenda } from "./agenda.js";
import { guardStudentPortal } from "./account-access.js";

const agenda = document.getElementById("agenda");
const search = document.getElementById("eventSearch");
const tabs = document.getElementById("eventTabs");
// Other pages link here with ?view=upcoming&eventId=…
const params = new URLSearchParams(window.location.search);
let view = params.get("view") === "past" ? "past" : "upcoming";
let targetId = params.get("eventId") || "";
let events = null;
let isWatching = false;

function getButton(event, session) {
    if (event.linkedCourseId && event.linkedAssignmentId) {
        const route = new URLSearchParams({ courseId: event.linkedCourseId, sectionId: event.linkedSectionId || "", contentId: event.linkedAssignmentId });
        return `<a class="btn" href="course-player.html?${escapeHtml(route)}">View assignment</a>`;
    }
    const link = safeUrl(event.joinLink, "");
    if (!link || link === "#") return "";
    const canJoin = !session.isDone && session.day === getDayKey(new Date());
    return `<a class="btn${canJoin ? " btn-primary" : ""}" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">${canJoin ? "Join session" : "Open link"}</a>`;
}

function renderEvents() {
    if (events) renderAgenda({ list: agenda, tabs, events, view, query: search.value, targetId, getButton });
}

function showTarget() {
    const event = events.find(({ id }) => id === targetId);
    if (!event) return;
    view = getSessions({ events: [event] }, new Date())[0]?.isDone ? "past" : "upcoming";
    renderEvents();
    agenda.querySelector(".is-target")?.scrollIntoView({ block: "center" });
}

tabs.addEventListener("click", (event) => {
    const button = event.target.closest("[data-view]");
    if (!button) return;
    view = button.dataset.view;
    targetId = "";
    renderEvents();
});
search.addEventListener("input", renderEvents);

onAuthStateChanged(auth, async (user) => {
    if (!(await guardStudentPortal(user)) || isWatching) return;
    isWatching = true;
    watchContent(CONTENT_PATHS.events, DEFAULT_EVENTS, (value) => {
        const isFirst = !events;
        events = (value || []).filter((event) => event?.date);
        renderEvents();
        if (isFirst && targetId) showTarget();
    });
});
