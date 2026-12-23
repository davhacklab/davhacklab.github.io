// The timetable of club sessions. Students see it on the events page, teachers edit it on theirs.
import { escapeHtml } from "./portal-data.js";
import { formatDay, getDayKey, getSessions } from "./home-items.js";
import { setHtml } from "./account-access.js";

function renderSession({ event, session }, targetId, getButton) {
    const state = [session.isNow && "is-now", session.isDone && "is-over", event.id === targetId && "is-target"].filter(Boolean).join(" ");
    return `
        <li class="${state}">
            <div><strong>${escapeHtml(session.note)}</strong><span class="note">${escapeHtml(event.badge || "")}</span></div>
            <div><h3>${escapeHtml(session.title)}</h3><p>${escapeHtml(session.detail)}</p></div>
            ${getButton(event, session)}
        </li>`;
}

function renderDay(day, sessions, targetId, getButton) {
    const isToday = day === getDayKey(new Date());
    return `
        <li${isToday ? ' class="is-today"' : ""}>
            <h2><b>${formatDay(day, { day: "numeric" })}</b><div><span>${isToday ? "Today" : formatDay(day, { weekday: "long" })}</span>${formatDay(day, day.slice(0, 4) === String(new Date().getFullYear()) ? { month: "long" } : { month: "long", year: "numeric" })}</div></h2>
            <ul>${sessions.map((item) => renderSession(item, targetId, getButton)).join("")}</ul>
        </li>`;
}

// Fills the list and its two tabs. getButton(event, session) returns what stands at the end of a row.
export function renderAgenda({ list, tabs, events, view, query, targetId = "", getButton }) {
    tabs.querySelectorAll("button").forEach((button) => {
        button.classList.toggle("active", button.dataset.view === view);
        button.setAttribute("aria-pressed", button.dataset.view === view);
    });

    const text = query.trim().toLowerCase();
    const byId = new Map(events.map((event) => [`session:${event.id}`, event]));
    const found = getSessions({ events }, new Date())
        .map((session) => ({ session, event: byId.get(session.id) }))
        .filter(({ session, event }) => session.isDone === (view === "past")
            && [event.title, event.summary, event.mentor, event.badge].join(" ").toLowerCase().includes(text))
        .sort((a, b) => a.session.day.localeCompare(b.session.day) || a.session.minutes - b.session.minutes);
    if (view === "past") found.reverse();

    const days = [...new Set(found.map(({ session }) => session.day))];
    setHtml(list, days.map((day) => renderDay(day, found.filter(({ session }) => session.day === day), targetId, getButton)).join("") || `
        <li class="empty">${text ? "<strong>No events match your search</strong>Try a shorter word." : view === "past" ? "<strong>No past events yet</strong>Finished sessions move here." : "<strong>Nothing planned yet</strong>New sessions show up here as soon as a teacher adds one."}</li>`);
}
