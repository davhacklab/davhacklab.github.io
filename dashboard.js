import { onAuthStateChanged, updateProfile } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import {
    CLUB_PICTURE,
    CONTENT_PATHS,
    DEFAULT_DASHBOARD_ANNOUNCEMENT,
    DEFAULT_EVENTS,
    DEFAULT_OVERVIEW_TASKS,
    DEFAULT_VIDEO_COURSES,
    auth,
    ensureStudentProfile,
    escapeHtml,
    getDisplayName,
    getOwnPicture,
    safeUrl,
    updateStudentProfile,
    watchCommunityPosts,
    watchContent,
    watchProjects,
    watchStudentProfile
} from "./portal-data.js";
import {
    EMPTY_COLLABORATION_STATE,
    getPendingCollaborationRequests,
    loadUserCollaborationState,
    respondToCollaborationRequest,
    watchCollaborationInbox
} from "./collaboration-state.js";
import { formatMetres, getDepth, normalizeCourses, syncProfileCourseStats } from "./course-content.js";
import { createDepthMeter } from "./depth-meter.js";
import { PROFILE_FIELDS, addDays, formatDay, getDayKey, getHomeItems, isOpen, toDate } from "./home-items.js";
import { getIcon, guardStudentPortal, setHtml, showDepth, showToast } from "./account-access.js";
import { createTide } from "./tide.js";

const $ = (id) => document.getElementById(id);
const OPEN_ROWS = 4;
const TOUR_STEPS = [
    { target: "#now", title: "Start here", text: "The most urgent thing is always up here, with the button you need." },
    { target: "#days", title: "Your next seven days", text: "The water stands higher on busy days. Pick anything below it and it comes up to the top." },
    { target: "#openSection", title: "No date, no rush", text: "Lessons and tasks you can do any time wait here. Tick a task when it is done." },
    { target: ".account", title: "How deep are you?", text: "Lessons, projects and sessions take you deeper. Open your profile to see your level." }
];
// What the page says when nothing is waiting.
const CALM = {
    id: "calm",
    title: "You’re all caught up",
    status: "enjoy the calm water",
    detail: "New work and sessions from your teachers show up here.",
    actions: [{ label: "Browse courses", url: "video-courses.html" }, { label: "Open community", url: "community.html" }]
};
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const dive = createDepthMeter($("depth"));

const state = {
    user: null,
    profile: null,
    courses: null,
    tasks: [],
    events: null,
    posts: [],
    projects: [],
    announcement: null,
    collaboration: EMPTY_COLLABORATION_STATE
};
// What the student looks at. Without an id it is the most urgent thing, and the seven days follow it.
// Only days with nothing in them need their own number (`empty`, in weeks from today).
let view = { id: "" };
let shownId = "";
let watchersAttached = false;
let isRowLeaving = false;

// ---------- helpers ----------
function readLocal(key) {
    try {
        return window.localStorage.getItem(key) || "";
    } catch {
        return "";
    }
}

function writeLocal(key, value) {
    try {
        window.localStorage.setItem(key, value);
    } catch (error) {
        console.warn("Unable to remember this on the device:", error);
    }
}

function getItems() {
    return getHomeItems({
        events: state.events,
        courses: state.courses,
        profile: state.profile,
        tasks: state.tasks,
        posts: state.posts,
        requests: getPendingCollaborationRequests(state.collaboration),
        uid: state.user.uid,
        user: state.user
    });
}

// ---------- the headline ----------
function getFocus(items) {
    if (view.empty) {
        return {
            id: "empty",
            title: view.empty < 0 ? "Nothing was planned" : "Nothing planned yet",
            status: `from ${getRangeName(view.empty)}`,
            detail: "New sessions and deadlines from your teachers show up here.",
            actions: []
        };
    }
    return (view.empty !== 0 && (items.find((item) => item.id === view.id) || items.find(isOpen))) || CALM;
}

function renderNow(focus) {
    shownId = focus.id;
    $("now").classList.toggle("is-long", focus.title.length > 36);
    setHtml($("nowTitle"), `<span>${escapeHtml(focus.title)}</span> <em${focus.isLate ? ' class="is-late"' : ""}>${escapeHtml(focus.status)}</em>`);
    $("nowText").textContent = focus.detail || "";
    const actions = getOffset(focus) ? [...focus.actions, { label: "Back to today", action: "today" }] : focus.actions;
    setHtml($("nowActions"), actions.map((action, index) => renderAction(action, `btn btn-large${index ? "" : " btn-primary"}`)).join(""));
}

function renderAction({ label, url, action, isExternal }, look) {
    return action
        ? `<button type="button" class="${look}" data-action="${action}">${escapeHtml(label)}</button>`
        : `<a class="${look}" href="${escapeHtml(safeUrl(url))}"${isExternal ? ' target="_blank" rel="noopener noreferrer"' : ""}>${escapeHtml(label)}</a>`;
}

// ---------- seven days ----------
const tide = createTide($("sea"), $("days"), $("seaMark"));

function getDays(offset) {
    const start = addDays(new Date(), offset * 7);
    return Array.from({ length: 7 }, (_, index) => getDayKey(addDays(start, index)));
}

function getOffset(focus) {
    if (view.empty) return view.empty;
    const away = focus.day ? Math.round((toDate(focus.day) - toDate(getDayKey(new Date()))) / 86400000) : 0;
    return Math.floor(away / 7);
}

function getRangeName(offset) {
    const days = getDays(offset);
    const short = { day: "numeric", month: "short" };
    return `${formatDay(days[0], short)} to ${formatDay(days[6], short)}`;
}

function renderDrop(item) {
    const look = ["drop", item.isNow && "is-now", item.isLate && "is-late", !isOpen(item) && "is-done"].filter(Boolean).join(" ");
    return `<li><button type="button" class="${look}" data-item="${escapeHtml(item.id)}"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.note)}</small></button></li>`;
}

function renderDays(items, focus) {
    const offset = getOffset(focus);
    const today = getDayKey(new Date());
    const days = getDays(offset).map((day) => ({
        day,
        own: items.filter((item) => item.day === day).sort((left, right) => left.minutes - right.minutes)
    }));

    $("weekTitle").textContent = offset ? getRangeName(offset) : "Next 7 days";
    // The month is named where it is not obvious: at the start of another week and when it changes.
    const nameMonth = (day, index) => (offset && !index) || day.endsWith("-01") ? ` ${formatDay(day, { month: "short" })}` : "";
    setHtml($("days"), days.map(({ day, own }, index) => `
        <li class="day${day === today ? " is-today" : ""}">
            <h3><span>${formatDay(day, { weekday: "short" })}</span> ${toDate(day).getDate()}${nameMonth(day, index)}${day === today ? " <b>Today</b>" : ""}</h3>
            <ul data-day="${day === today ? "Today" : formatDay(day, { weekday: "long", day: "numeric", month: "long" })}">${own.map(renderDrop).join("")}</ul>
        </li>`).join(""));

    // A session fills more of a day than a deadline does, and finished things let the water calm down.
    const levels = days.map(({ own }) => Math.min(1, own.filter(isOpen).reduce((sum, item) => sum + (item.kind === "session" ? 0.65 : 0.45), 0)));
    tide.show(levels, view.empty ? 3 : days.findIndex(({ day }) => day === (focus.day || today)));
}

function goToWeek(offset) {
    const days = getDays(offset);
    const own = getItems().filter((item) => days.includes(item.day) || (!offset && !item.day));
    const pick = own.find(isOpen) || own.find((item) => item.day);
    surface(pick ? { id: pick.id } : { empty: offset });
}

// ---------- any time ----------
function renderRow(item) {
    const title = escapeHtml(item.title);
    const picture = item.picture || item.face
        ? `<img${item.face ? ' class="is-face"' : ""} src="${escapeHtml(safeUrl(item.picture || item.face, "images/avatar.png"))}" alt="" width="40" height="40" />`
        : item.taskId ? "" : getIcon(item.icon);
    return `
        <li${item.isDone ? ' class="is-done"' : ""}>
            ${item.taskId ? `<label class="tick"><input type="checkbox" data-task="${escapeHtml(item.taskId)}" aria-label="Done: ${title}"${item.isDone ? " checked" : ""} /><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 12 5 5L20 6" /></svg></label>` : ""}
            <button type="button" class="open-item" data-item="${escapeHtml(item.id)}">${picture}<span><strong>${title}</strong>${item.note ? `<small>${escapeHtml(item.note)}</small>` : ""}</span></button>
        </li>`;
}

function renderOpen(items) {
    const undated = items.filter((item) => !item.day);
    const open = undated.filter(isOpen);
    const done = undated.filter((item) => !isOpen(item));
    $("openAll").hidden = open.length <= OPEN_ROWS && !done.length;
    $("openAll").textContent = open.length > OPEN_ROWS ? `See all ${open.length}` : "See all";
    setHtml($("openList"), open.slice(0, OPEN_ROWS).map(renderRow).join("") || '<li class="empty">Nothing else is waiting for you.</li>');
    setHtml($("listOpen"), open.map(renderRow).join("") || '<li class="empty">Everything is done.</li>');
    $("listDoneSection").hidden = !done.length;
    setHtml($("listDone"), done.map(renderRow).join(""));
}

// ---------- picking something ----------
function findPlace(id) {
    return [...document.querySelectorAll("#days [data-item], #openList [data-item]")].find((button) => button.dataset.item === id)?.querySelector("strong");
}

function getWayTo(place, title) {
    const from = place.getBoundingClientRect();
    const to = title.getBoundingClientRect();
    const scale = parseFloat(getComputedStyle(place).fontSize) / parseFloat(getComputedStyle(title).fontSize);
    return `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scale})`;
}

// The picked thing rises out of the water and becomes the headline. The old one sinks back to its place.
function surface(nextView) {
    const title = $("nowTitle");
    const oldId = shownId;
    const ghost = title.cloneNode(true);
    view = nextView;
    renderAll();
    if (shownId === oldId || reducedMotion.matches || document.hidden) return;

    const place = findPlace(shownId);
    const motion = { duration: 620, easing: "cubic-bezier(0.16, 1, 0.3, 1)" };
    title.animate([
        { transform: place ? getWayTo(place, title) : "translateY(28px)", opacity: 0 },
        { opacity: 0, offset: 0.06 },
        { opacity: 1, offset: 0.36 },
        { transform: "none", opacity: 1 }
    ], motion);
    [$("nowText"), $("nowActions")].forEach((element, index) => element.animate(
        [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }],
        { ...motion, duration: 460, delay: 200 + index * 60, fill: "backwards" }
    ));

    const oldPlace = findPlace(oldId);
    ghost.removeAttribute("id");
    ghost.className = "now-ghost";
    ghost.setAttribute("aria-hidden", "true");
    $("now").append(ghost);
    ghost.animate([{ transform: "none", opacity: 1 }, { opacity: 0, offset: 0.45 }, { transform: oldPlace ? getWayTo(oldPlace, ghost) : "translateY(28px)", opacity: 0 }], { duration: 340, easing: "cubic-bezier(0.4, 0, 0.6, 1)" })
        .finished.catch(() => {}).then(() => ghost.remove());

    if (place?.closest("#days")) {
        const box = place.getBoundingClientRect();
        tide.splash(box.left + box.width / 2 - $("sea").getBoundingClientRect().left);
    }
}

function pick(id) {
    $("listDialog").close();
    surface({ id });
    // Reading and acting go on at the headline, for a keyboard and on a phone where it is off screen.
    $("nowTitle").focus({ preventScroll: true });
    if ($("nowTitle").getBoundingClientRect().top < 0) $("now").scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth" });
}

// ---------- doing something ----------
function saveTask(task, isDone) {
    return updateStudentProfile(state.user.uid, (profile) => syncProfileCourseStats({
        ...profile,
        assignments: [
            ...profile.assignments.filter((item) => (item.id || item.title) !== task.id),
            { id: task.id, title: task.title, source: "task", status: isDone ? "completed" : "up-next", updatedAt: new Date().toISOString() }
        ]
    }, state.courses || []));
}

async function toggleTask(taskId, isDone) {
    const task = state.tasks.find((item) => item.id === taskId);
    if (!task) return;

    // Save at once and let the row close meanwhile. A closed row must not come back half way.
    const saving = saveTask(task, isDone);
    const box = isDone && !reducedMotion.matches && !document.hidden && document.querySelector(`#openList [data-task="${CSS.escape(taskId)}"]`);
    if (box) {
        isRowLeaving = true;
        box.checked = true;
        const row = box.closest("li");
        row.style.overflow = "hidden";
        const height = `${row.offsetHeight}px`;
        const closing = row.animate([{ height, opacity: 1 }, { height, opacity: 1, offset: 0.45 }, { height: "0px", opacity: 0 }], { duration: 480, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "forwards" });
        tide.celebrate();
        // Browsers pause animations in a tab nobody looks at. The list must not wait for that.
        await Promise.race([closing.finished.catch(() => {}), new Promise((resolve) => { window.setTimeout(resolve, 700); })]);
        isRowLeaving = false;
    }

    try {
        await saving;
        if (isDone) showToast("Task done", { label: "Undo", run: () => toggleTask(taskId, false) });
        surface(isDone ? { id: "" } : { id: `task:${taskId}` });
    } catch (error) {
        reportSaveError(error);
        ["openList", "listOpen", "listDone"].forEach((id) => { $(id).dataset.html = ""; });
        renderAll();
    }
}

function reportSaveError(error) {
    console.error("Unable to save the task:", error);
    showToast("That did not save. Check your internet and try again.");
}

async function answerRequest(fromUserId, decision, button) {
    const buttons = [...button.parentElement.children];
    buttons.forEach((item) => { item.disabled = true; });
    button.setAttribute("aria-busy", "true");
    try {
        await respondToCollaborationRequest({ fromUserId, decision });
        state.collaboration = await loadUserCollaborationState();
        surface({ id: "" });
        showToast(decision === "accepted" ? "You are now project partners. Their email is in your profile." : "Request declined");
    } catch (error) {
        console.error("Unable to answer the request:", error);
        showToast("Your answer did not save. Please try again.");
        button.removeAttribute("aria-busy");
        buttons.forEach((item) => { item.disabled = false; });
    }
}

function runAction(button) {
    const item = getItems().find(({ id }) => id === shownId);
    const actions = {
        done: () => toggleTask(item.taskId, true),
        undo: () => toggleTask(item.taskId, false),
        accepted: () => answerRequest(item.fromUserId, "accepted", button),
        declined: () => answerRequest(item.fromUserId, "declined", button),
        "edit-profile": () => openProfile(true),
        today: () => goToWeek(0)
    };
    actions[button.dataset.action]();
}

// ---------- search ----------
function getSearchItems() {
    const planned = getItems().filter((item) => item.kind === "session" || item.kind === "assignment");
    return [
        ...(state.courses || []).map((course) => ({ kind: "Course", icon: "book", title: course.title, url: `course-player.html?courseId=${encodeURIComponent(course.id)}` })),
        ...planned.map((item) => ({ kind: item.kind === "session" ? "Session" : "Assignment", icon: item.kind === "session" ? "calendar" : "file", title: item.title, url: item.pageUrl })),
        ...state.projects.map((project) => ({ kind: "Project", icon: "box", title: project.title, url: project.projectLink || "projects.html" }))
    ];
}

function renderSearch() {
    const query = $("searchInput").value.trim().toLowerCase();
    const found = getSearchItems().filter((item) => item.title.toLowerCase().includes(query)).slice(0, 7);
    setHtml($("searchResults"), found.map((item) => `
        <li><a href="${escapeHtml(safeUrl(item.url))}">${getIcon(item.icon)}<span>${escapeHtml(item.title)}</span><small>${item.kind}</small></a></li>`).join("")
        || `<li class="empty">Nothing found for “${escapeHtml($("searchInput").value.trim())}”. Try a shorter word.</li>`);
}

function openSearch() {
    if (!state.profile || document.querySelector("dialog[open]")) return;
    $("searchInput").value = "";
    renderSearch();
    $("searchDialog").showModal();
}

function moveInSearch(event) {
    const stops = [$("searchInput"), ...$("searchResults").querySelectorAll("a")];
    const at = stops.indexOf(document.activeElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        stops[at + (event.key === "ArrowDown" ? 1 : -1)]?.focus();
    } else if (event.key === "Enter" && at === 0) {
        stops[1]?.click();
    }
}

// ---------- profile and depth ----------
function getProfileName() {
    return state.profile.displayName === "Student" ? getDisplayName(state.user, "Student") : state.profile.displayName;
}

function getOwnDepth() {
    return getDepth(state.profile, state.courses || [], state.projects.filter((project) => project.ownerId === state.user.uid).length);
}

function renderProfile() {
    const { profile, user } = state;
    const { parts, metres, zone, next, toNext } = getOwnDepth();
    showDepth(formatMetres(metres));
    $("profileName").textContent = document.querySelector(".account-name").textContent = getProfileName();
    $("profileSubtitle").textContent = profile.headline || profile.track || profile.school || "Add a headline so others know what you build.";
    const avatar = safeUrl(user.photoURL, "images/avatar.png");
    if ($("profileAvatar").getAttribute("src") !== avatar) $("profileAvatar").src = avatar;
    $("profileTags").hidden = !profile.teacherTags.length;
    $("profileTags").textContent = `Your teachers say: ${profile.teacherTags.join(", ")}`;

    // A level alone changes nothing. The next step towards the next one does.
    const step = getItems().find((item) => isOpen(item) && ["assignment", "lesson", "task"].includes(item.kind));
    const worth = step && parts.find((part) => part.kinds.includes(step.kind)).each;
    $("depthTitle").textContent = `${zone.level} learner`;
    $("depthText").textContent = [
        next ? `${formatMetres(toNext)} more and you are ${next.level}.` : "This is as deep as the ocean zones go.",
        step && `“${step.title}” takes you ${worth} m deeper.`
    ].filter(Boolean).join(" ");
    setHtml($("depthActions"), step ? renderAction(step.actions[0].action ? { label: "Show me", action: "show-step" } : step.actions[0], "btn btn-primary") : "");
    $("depthActions").dataset.step = step?.id || "";
    setHtml($("depthParts"), parts.map((part) => `<li><span>${part.label}</span><span>${part.count} × ${part.each} m</span><b>${formatMetres(part.count * part.each)}</b></li>`).join(""));

    const { contacts } = state.collaboration;
    $("partnerSection").hidden = !contacts.length;
    setHtml($("partnerList"), contacts.map((contact) => `
        <li>
            <img src="${escapeHtml(safeUrl(contact.avatar, "images/avatar.png"))}" alt="" width="40" height="40" />
            <div><strong>${escapeHtml(contact.name || "DHIVE member")}</strong>${contact.email ? `<a href="mailto:${escapeHtml(contact.email)}">${escapeHtml(contact.email)}</a>` : ""}</div>
        </li>`).join(""));
}

function showProfileForm(isEditing) {
    $("profileView").hidden = isEditing;
    $("profileEditForm").hidden = !isEditing;
    $("profileDialog").setAttribute("aria-labelledby", isEditing ? "profileEditTitle" : "profileName");
    if (!isEditing) return;
    const { elements } = $("profileEditForm");
    PROFILE_FIELDS.forEach((field) => {
        elements[field].value = field === "displayName" ? getProfileName() : state.profile[field] || "";
    });
    $("profileEditMessage").textContent = "";
    elements.displayName.focus();
}

function openProfile(isEditing = false) {
    if (!$("profileDialog").open) {
        $("profileDialog").showModal();
        dive(getOwnDepth().metres);
    }
    showProfileForm(isEditing);
}

async function saveProfile(event) {
    event.preventDefault();
    const form = $("profileEditForm");
    const details = Object.fromEntries(PROFILE_FIELDS.map((field) => [field, form.elements[field].value.trim()]));
    if (details.displayName.length < 2) {
        $("profileEditMessage").textContent = "Add your name to save.";
        form.elements.displayName.focus();
        return;
    }

    const button = $("profileSaveBtn");
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    button.textContent = "Saving…";
    try {
        await updateStudentProfile(state.user.uid, (profile) => ({ ...profile, ...details }));
        // Posts and projects take the name from the account, so both must match.
        await updateProfile(state.user, { displayName: details.displayName });
        showProfileForm(false);
        showToast("Profile saved");
    } catch (error) {
        console.error("Unable to save the profile:", error);
        $("profileEditMessage").textContent = error.notice || "That did not save. Check your internet and try again.";
    } finally {
        button.disabled = false;
        button.removeAttribute("aria-busy");
        button.textContent = "Save profile";
    }
}

// ---------- announcement and first visit tour ----------
function getAnnouncementKey() {
    return `hacklab.dashboard.announcement.dismissed.${state.user.uid}`;
}

function getAnnouncementRevision() {
    const { id, updatedAt, title } = state.announcement;
    return [id, updatedAt, title].join("::");
}

function showAnnouncement() {
    const { isActive, title, summary, details, imageUrl, ctaUrl, ctaLabel } = state.announcement;
    const isNew = isActive && title && summary && details && readLocal(getAnnouncementKey()) !== getAnnouncementRevision();
    if (!isNew) {
        if (!$("announcementDialog").open) startTour();
        return;
    }

    const link = safeUrl(ctaUrl, "");
    $("announcementImage").src = getOwnPicture(imageUrl) || CLUB_PICTURE;
    $("announcementTitle").textContent = title;
    $("announcementSummary").textContent = summary;
    $("announcementDetails").innerHTML = details.split(/\n+/).filter((line) => line.trim()).map((line) => `<p>${escapeHtml(line)}</p>`).join("");
    $("announcementLink").hidden = !link;
    $("announcementLink").href = link || "events.html";
    $("announcementLink").textContent = ctaLabel || "Open details";
    if (!document.querySelector("dialog[open]")) $("announcementDialog").showModal();
}

function rememberAnnouncement() {
    writeLocal(getAnnouncementKey(), getAnnouncementRevision());
}

function startTour() {
    const pendingKey = `hacklab.dashboard.walkthrough.pending.v1.${state.user.uid}`;
    const doneKey = `hacklab.dashboard.walkthrough.v1.${state.user.uid}`;
    if (!readLocal(pendingKey) || readLocal(doneKey) === "done" || !$("tourCard").hidden) return;

    let step = -1;
    const clearTarget = () => document.querySelector(".is-tour-target")?.classList.remove("is-tour-target");
    const showStep = () => {
        clearTarget();
        step += 1;
        if (step >= TOUR_STEPS.length) {
            endTour();
            return;
        }
        const { target, title, text } = TOUR_STEPS[step];
        const element = document.querySelector(target);
        element.classList.add("is-tour-target");
        element.scrollIntoView({ block: "center", behavior: reducedMotion.matches ? "auto" : "smooth" });
        $("tourTitle").textContent = title;
        $("tourText").textContent = text;
        $("tourNext").textContent = step === TOUR_STEPS.length - 1 ? "Start" : "Next";
        $("tourNext").focus({ preventScroll: true });
    };
    const endTour = () => {
        clearTarget();
        $("tourCard").hidden = true;
        $("tourNext").removeEventListener("click", showStep);
        writeLocal(doneKey, "done");
        window.scrollTo({ top: 0 });
    };

    $("tourCard").hidden = false;
    $("tourNext").addEventListener("click", showStep);
    $("tourSkip").addEventListener("click", endTour, { once: true });
    $("tourCard").addEventListener("keydown", (event) => {
        if (event.key === "Escape") endTour();
    });
    showStep();
}

// ---------- page ----------
function renderAll() {
    if (!state.profile || isRowLeaving) return;
    renderProfile();
    saveSnapshot();
    openFromAddress();
    if (!state.events || !state.courses) return;
    const items = getItems();
    const focus = getFocus(items);
    renderNow(focus);
    renderDays(items, focus);
    renderOpen(items);
    document.querySelectorAll("[data-item]").forEach((button) => button.setAttribute("aria-pressed", button.dataset.item === focus.id));
}

// The other pages link to dashboard.html#profile and dashboard.html#search.
function openFromAddress() {
    const open = { "#profile": () => openProfile(), "#search": openSearch }[window.location.hash];
    if (!open || !state.profile) return;
    window.history.replaceState(null, "", window.location.pathname);
    open();
}

// The last view of this tab paints at once when the student comes back from another page.
// Logging out clears sessionStorage, so the next person on a shared computer never sees it.
const SNAPSHOT_KEY = "dhive.overview";

function saveSnapshot() {
    try {
        const { user, announcement, ...data } = state;
        sessionStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ uid: user.uid, data }));
    } catch {
        // A full or blocked storage only costs the head start.
    }
}

function restoreSnapshot() {
    try {
        const saved = JSON.parse(sessionStorage.getItem(SNAPSHOT_KEY));
        if (saved?.uid !== state.user.uid) return;
        Object.assign(state, saved.data);
        renderAll();
    } catch (error) {
        console.warn("Unable to restore the last view:", error);
    }
}

function attachWatchers() {
    const { uid } = state.user;
    const update = (key, normalize = (value) => value) => (value) => {
        state[key] = normalize(value);
        renderAll();
    };

    watchStudentProfile(uid, update("profile"));
    watchContent(CONTENT_PATHS.overviewTasks, DEFAULT_OVERVIEW_TASKS, update("tasks", (tasks) => (tasks || []).filter((task) => task?.id)));
    watchContent(CONTENT_PATHS.videoCourses, DEFAULT_VIDEO_COURSES, update("courses", (courses) => normalizeCourses(courses)));
    watchContent(CONTENT_PATHS.events, DEFAULT_EVENTS, update("events", (events) => (events || []).filter((event) => event?.date)));
    watchContent(CONTENT_PATHS.dashboardAnnouncement, DEFAULT_DASHBOARD_ANNOUNCEMENT, (announcement) => {
        state.announcement = { ...DEFAULT_DASHBOARD_ANNOUNCEMENT, ...announcement };
        showAnnouncement();
    });
    // shortcut: only the newest posts are counted, keep a total on the profile if the feed outgrows its limit
    watchCommunityPosts(update("posts"));
    watchProjects(update("projects"));
    watchCollaborationInbox(uid, async () => {
        try {
            update("collaboration")(await loadUserCollaborationState());
        } catch (error) {
            console.error("Unable to load project requests:", error);
        }
    });
}

document.addEventListener("click", (event) => {
    const target = event.target.closest("[data-item], [data-action]");
    if (!target) return;
    if (target.dataset.item) pick(target.dataset.item);
    else if (target.dataset.action === "show-step") {
        $("profileDialog").close();
        pick($("depthActions").dataset.step);
    } else runAction(target);
});
document.addEventListener("change", (event) => {
    if (event.target.dataset.task) toggleTask(event.target.dataset.task, event.target.checked);
});
document.addEventListener("keydown", (event) => {
    const isShortcut = event.key === "/" ? !event.target.closest("input, textarea") : event.key === "k" && (event.ctrlKey || event.metaKey);
    if (!isShortcut) return;
    event.preventDefault();
    openSearch();
});
$("weekPrev").addEventListener("click", () => goToWeek(getOffset(getFocus(getItems())) - 1));
$("weekNext").addEventListener("click", () => goToWeek(getOffset(getFocus(getItems())) + 1));
$("openAll").addEventListener("click", () => $("listDialog").showModal());
$("searchOpen").addEventListener("click", openSearch);
$("searchInput").addEventListener("input", renderSearch);
$("searchDialog").addEventListener("keydown", moveInSearch);
$("profileEditForm").addEventListener("submit", saveProfile);
$("profileCancel").addEventListener("click", () => showProfileForm(false));
$("announcementLink").addEventListener("click", rememberAnnouncement);
$("announcementDialog").addEventListener("close", () => {
    rememberAnnouncement();
    startTour();
});
window.addEventListener("hashchange", openFromAddress);
// "Starts in 20 minutes" must stay true while the page is open.
window.setInterval(renderAll, 60000);

onAuthStateChanged(auth, async (user) => {
    state.user = user;
    if (user) restoreSnapshot();
    if (!(await guardStudentPortal(user)) || watchersAttached) return;

    watchersAttached = true;
    attachWatchers();
    ensureStudentProfile(user).catch((error) => console.error("Unable to prepare the profile:", error));
});
