import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import {
    CLUB_PICTURE,
    CONTENT_PATHS,
    DEFAULT_AUTHORITY_ARTICLES,
    DEFAULT_DASHBOARD_ANNOUNCEMENT,
    DEFAULT_EVENTS,
    DEFAULT_OVERVIEW_TASKS,
    DEFAULT_RESOURCES,
    DEFAULT_VIDEO_COURSES,
    auth,
    createClientId,
    createProject,
    deleteProject,
    escapeHtml,
    getDisplayName,
    getOwnPicture,
    safeUrl,
    saveContent,
    updateStudentProfile,
    watchContent,
    watchContentRecords,
    watchProjects,
    watchStudents
} from "./portal-data.js";
import {
    EMPTY_COLLABORATION_STATE,
    getPendingCollaborationRequests,
    loadUserCollaborationState,
    respondToCollaborationRequest,
    watchCollaborationInbox
} from "./collaboration-state.js";
import { DEPTH_ZONES, formatMetres, getCourseItems, getCoursePicture, isAssignmentContent, isOwnCourse, normalizeCourses, normalizeEmbedUrl } from "./course-content.js";
import { changeStudent, getChecked, getPeople, getWaiting, getWork, markAsChecked, toLink, toTimeFields, toTimeRange } from "./teacher-items.js";
import { applyMarkdownFormat, getReadTime } from "./article-format.js";
import { deleteAfterAsking, getFace, getIcon, guardTeacherPortal, saveWindow, setHtml, showProblem, showToast, whileBusy } from "./account-access.js";
import { mountCommunityExperience } from "./community-experience.js";
import { renderAgenda } from "./agenda.js";
import { createDepthMeter } from "./depth-meter.js";
import { createTide } from "./tide.js";

const $ = (id) => document.getElementById(id);
const OPEN_ROWS = 4;
const CALM_WATER = [0.2, 0.34, 0.16, 0.3, 0.52, 0.3, 0.18];
// What the page says when nothing waits.
const CALM = {
    title: "Nothing waits for you",
    status: "enjoy the calm water",
    detail: "Work that students hand in and questions without an answer show up here.",
    actions: [{ label: "Add a session", action: "add-session" }, { label: "Open community", url: "#community" }]
};

const state = {
    students: null,
    projects: null,
    questions: [],
    collaboration: EMPTY_COLLABORATION_STATE,
    announcement: null,
    courses: null,
    tasks: [],
    resources: [],
    events: [],
    articles: []
};
let me = null;
let hasFailed = false;
let community = null;
let people = [];
let work = [];
let waiting = [];
let pickedId = ""; // a request someone clicked: it stands on top until it is answered
let eventView = "upcoming";
let editedItem = null;
let openWork = null;
let openStudentId = "";

const tide = createTide($("sea"), $("waterline"), $("seaMark"));
const dive = createDepthMeter($("studentDepth"));

// ---------- tabs ----------
const panels = [...document.querySelectorAll("[data-panel]")];

// The six parts of this page have their own address each, so the back button and links work.
function showPanel() {
    const name = window.location.hash.slice(1) || "overview";
    if (!panels.some((panel) => panel.dataset.panel === name)) return; // the skip link, for example
    panels.forEach((panel) => { panel.hidden = panel.dataset.panel !== name; });
    document.querySelectorAll(".nav-item").forEach((link) => {
        const isHere = link.hash === `#${name}`;
        link.classList.toggle("active", isHere);
        if (isHere) {
            link.setAttribute("aria-current", "page");
            document.title = `${link.textContent.trim()} - DHIVE`;
        } else link.removeAttribute("aria-current");
    });
    window.scrollTo(0, 0);
}

// ---------- the headline and what waits ----------
function getHeadline() {
    const picked = waiting.find(({ id }) => id === pickedId);
    const open = waiting.filter(({ kind }) => kind === "work");
    if (picked || open.length < 2) return picked || waiting[0] || CALM;
    return {
        id: open[0].id,
        title: `${open.length} pieces of work`,
        status: "are waiting for you",
        detail: `The first one is “${open[0].title}” from ${open[0].name}. ${open[0].detail}`,
        actions: open[0].actions
    };
}

function renderButton({ label, url, action }, id, index) {
    const look = `btn btn-large${index ? "" : " btn-primary"}`;
    return url ? `<a class="${look}" href="${url}">${label}</a>`
        : `<button type="button" class="${look}" data-do="${action}" data-id="${escapeHtml(id || "")}">${label}</button>`;
}

function getInitials(name) {
    const words = name.trim().split(/\s+/);
    return escapeHtml([words[0], words.length > 1 && words.at(-1)].filter(Boolean).map((word) => [...word][0]).join("").toUpperCase());
}

function renderRow(item) {
    const action = { work: "check", question: "answer", request: "pick" }[item.kind];
    const face = item.kind === "work" ? `<span class="initials" aria-hidden="true">${getInitials(item.name)}</span>`
        : `<img class="is-face" src="${escapeHtml(safeUrl(item.face, "images/avatar.png"))}" alt="" width="40" height="40" />`;
    return `<li><button type="button" class="open-item" data-do="${action}" data-id="${escapeHtml(item.id)}">${face}<span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.note)}</small></span></button></li>`;
}

function renderWaiting() {
    const { id, title, status, detail, actions } = getHeadline();
    const checked = getChecked(work);
    $("now").classList.toggle("is-long", title.length > 36);
    setHtml($("nowTitle"), `<span>${escapeHtml(title)}</span> <em>${escapeHtml(status)}</em>`);
    $("nowText").textContent = detail;
    setHtml($("nowActions"), actions.map((action, index) => renderButton(action, id, index)).join(""));

    setHtml($("openList"), waiting.slice(0, OPEN_ROWS).map(renderRow).join("") || '<li class="empty">Nothing right now.</li>');
    $("openAll").hidden = waiting.length <= OPEN_ROWS && !checked.length;
    $("openAll").textContent = waiting.length > OPEN_ROWS ? `See all ${waiting.length}` : "Checked work";
    setHtml($("listOpen"), waiting.map(renderRow).join("") || '<li class="empty">Nothing right now.</li>');
    $("listDoneSection").hidden = !checked.length;
    setHtml($("listDone"), checked.map(renderRow).join(""));
}

async function answerRequest(id, decision, button) {
    const { fromUserId } = waiting.find((item) => item.id === id);
    try {
        await whileBusy(button, async () => {
            await respondToCollaborationRequest({ fromUserId, decision });
            await loadRequests();
        });
        $("nowTitle").focus({ preventScroll: true });
        showToast(decision === "accepted" ? "You are partners now. You can see each other’s email address." : "Request declined");
    } catch (error) {
        console.error("Unable to answer the request:", error);
        showToast("Your answer did not save. Please try again.");
    }
}

async function loadRequests() {
    state.collaboration = await loadUserCollaborationState();
    render();
}

// ---------- the students, each at their own depth ----------
function renderStudents() {
    const query = $("studentSearch").value.trim().toLowerCase();
    const shown = people.filter(({ name, profile }) => [name, profile.email, profile.classSection, profile.school, profile.track, ...profile.teacherTags].join(" ").toLowerCase().includes(query));
    const zones = DEPTH_ZONES.map((zone) => ({ zone, own: shown.filter(({ depth }) => depth.zone === zone) })).filter(({ own }) => own.length || !query);
    $("studentsTitle").textContent = state.students?.length ? `Your ${people.length === 1 ? "student" : `${people.length} students`}` : "Your students";
    setHtml($("zones"), zones.map(({ zone, own }) => `
        <li>
            <h3>${zone.from ? `<span>${formatMetres(zone.from)}</span>` : ""}${zone.name}<small>${zone.level}</small></h3>
            ${own.length ? `<ul>${own.map(renderStudent).join("")}</ul>` : `<p>${state.students ? "Nobody here yet" : hasFailed ? "" : "Looking for your students…"}</p>`}
        </li>`).join("") || `<li class="empty"><strong>No student matches “${escapeHtml(query)}”</strong>Try a shorter word.</li>`);
}

function renderStudent({ userId, name, depth }) {
    const open = work.filter((entry) => entry.userId === userId && entry.isWaiting).length;
    return `
        <li><button type="button" class="drop" id="student-${escapeHtml(userId)}" data-do="student" data-id="${escapeHtml(userId)}">
            <span class="initials" aria-hidden="true">${getInitials(name)}</span>
            <span><strong>${escapeHtml(name)}</strong><small>${formatMetres(depth.metres)}${open ? ` <b>${open} to check</b>` : ""}</small></span>
        </button></li>`;
}

function getFacts({ profile }) {
    const portfolio = safeUrl(profile.portfolioUrl, "");
    return [
        ["Email", profile.email, `mailto:${profile.email}`],
        ["Phone", profile.phone, `tel:${String(profile.phone).replace(/[^\d+]/g, "")}`],
        ["Class", profile.classSection],
        ["School", profile.school],
        ["Interest", profile.track],
        ["City", profile.location],
        ["Portfolio", portfolio.replace(/^https?:\/\/(www\.)?|\/$/g, ""), portfolio]
    ].filter(([, value]) => value);
}

// The parts of the window that follow the saved data. The form is left alone, so nothing typed gets lost.
function renderStudentWindow() {
    const person = people.find(({ userId }) => userId === openStudentId);
    if (!person) return;
    const { profile, name } = person;
    $("studentInitials").innerHTML = getInitials(name);
    $("studentName").textContent = name;
    $("studentHeadline").textContent = profile.headline || "No headline yet";
    setHtml($("studentFacts"), `
        ${profile.bio ? `<p>${escapeHtml(profile.bio)}</p>` : ""}
        <dl class="facts">${getFacts(person).map(([label, value, link]) => `<div><dt>${label}</dt><dd>${link ? `<a href="${escapeHtml(link)}"${label === "Portfolio" ? ' target="_blank" rel="noopener noreferrer"' : ""}>${escapeHtml(value)}</a>` : escapeHtml(value)}</dd></div>`).join("")}</dl>`);
    const own = work.filter(({ userId }) => userId === openStudentId);
    $("studentWorkSection").hidden = !own.length;
    setHtml($("studentWork"), own.map(({ id, assignment, isWaiting }) => `
        <li><button type="button" class="open-item" data-do="check" data-id="${escapeHtml(id)}">${getIcon(isWaiting ? "file" : "check")}<span><strong>${escapeHtml(assignment.title)}</strong><small>${isWaiting ? "<b>Waiting for you</b>" : escapeHtml(assignment.awardedPoints ? `Checked, ${assignment.awardedPoints} points` : "Checked")}</small></span></button></li>`).join(""));
}

function openStudent(userId) {
    const { depth, profile } = people.find((person) => person.userId === userId);
    openStudentId = userId;
    renderStudentWindow();
    $("studentLevel").textContent = `${depth.zone.level} learner, ${formatMetres(depth.metres)}`;
    $("studentParts").innerHTML = depth.parts.map(({ label, stat, count, each }) => `
        <li>${stat ? `<label for="stat-${stat}">${label}</label><span><input type="text" id="stat-${stat}" name="${stat}" value="${count}" inputmode="numeric" maxlength="4" autocomplete="off" /> × ${each} m</span>` : `<span>${label}</span><span>${count} × ${each} m</span>`}<b>${formatMetres(count * each)}</b></li>`).join("");
    $("studentForm").elements.tags.value = profile.teacherTags.join(", ");
    $("studentForm").querySelector(".form-message").textContent = "";
    $("studentDialog").showModal();
    dive(depth.metres);
}

function saveStudent(event) {
    event.preventDefault();
    const { elements } = event.target;
    const userId = openStudentId;
    // Compared with what stood there when the window opened: the student may have finished something since.
    const typed = [...$("studentParts").querySelectorAll("input")].filter((input) => input.value.trim() !== input.defaultValue);
    const wrong = typed.find((input) => !/^\d+$/.test(input.value.trim()));
    if (wrong) {
        showProblem(event.target, wrong.name, "Only whole numbers fit here.");
        return;
    }
    const numbers = Object.fromEntries(typed.map((input) => [input.name, Number(input.value)]));
    const teacherTags = [...new Set(elements.tags.value.split(",").map((tag) => tag.trim()).filter(Boolean))];
    saveWindow(event.target, () => updateStudentProfile(userId, (profile) => changeStudent(profile, { teacherTags, numbers }, state.courses)), "Saved. The student sees it now.");
}

// ---------- checking work ----------
function openCheck(id) {
    openWork = work.find((entry) => entry.id === id);
    if (!openWork) return;
    const { assignment, name, isWaiting } = openWork;
    const [item] = isWaiting ? getWaiting({ work: [openWork], requests: [], questions: [] }) : getChecked([openWork]);
    const worth = parseInt(assignment.points, 10) || 0;
    const link = safeUrl(assignment.submissionUrl, "");
    const { elements } = $("workForm");
    $("workTitle").textContent = item.title;
    $("workText").textContent = `By ${name}. ${item.detail}`;
    $("workLink").innerHTML = link ? `<a class="btn" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">Open the work${getIcon("open")}</a>` : '<p class="note">There is no link to open.</p>';
    elements.points.value = isWaiting ? worth || "" : assignment.awardedPoints || 0;
    $("workWorth").textContent = worth ? `Full points are ${worth}.` : "This assignment has no fixed points.";
    elements.note.value = assignment.teacherFeedback || "";
    $("workForm").querySelector(".form-message").textContent = "";
    $("workForm").querySelector('[type="submit"]').textContent = isWaiting ? "Mark as done" : "Save changes";
    $("listDialog").close();
    $("studentDialog").close();
    $("workDialog").showModal();
}

async function saveCheck(event) {
    event.preventDefault();
    const { userId, name, assignment, isWaiting } = openWork;
    const { points, note } = event.target.elements;
    if (!/^\d*$/.test(points.value.trim())) {
        showProblem(event.target, "points", "Only whole numbers fit here.");
        return;
    }
    const result = { awardedPoints: Number(points.value), teacherFeedback: note.value.trim() };
    await saveWindow(event.target, () => updateStudentProfile(userId, (profile) => markAsChecked(profile, assignment, result, state.courses)), `Checked. ${name} sees it now.`);
    if (!isWaiting || $("workDialog").open) return;
    tide.celebrate();
    $("nowTitle").focus({ preventScroll: true });
}

// ---------- the lists teachers write: tasks, resources, sessions, articles ----------
// `toForm` says what the fields show, `toItem` what is saved. Whatever a window does not show stays as it was.
const LISTS = {
    tasks: {
        path: CONTENT_PATHS.overviewTasks,
        toItem: (values) => ({ ...values, actionLabel: values.actionLabel || "Open" }),
        added: "Task added. Every student sees it now."
    },
    resources: {
        path: CONTENT_PATHS.resources,
        // Older entries keep their small line in three parts. Students see them as one.
        toForm: ({ badge, meta, footerLeft, ...rest }) => ({ ...rest, badge: [badge, meta, footerLeft].filter(Boolean).join(" · ") }),
        toItem: (values) => ({ ...values, meta: "", footerLeft: "", footerRight: values.footerRight || "Open" }),
        added: "Resource added. Every student sees it now."
    },
    events: {
        path: CONTENT_PATHS.events,
        sort: (left, right) => String(left.date).localeCompare(String(right.date)),
        toForm: (event) => ({ ...event, ...toTimeFields(event.timeRange), assignment: [event.linkedCourseId, event.linkedAssignmentId].join("|") }),
        check: ({ start, end }) => end && !start ? ["start", "Say when it starts, too."] : end && end <= start ? ["end", "It ends before it starts."] : null,
        toItem: ({ start, end, assignment, ...values }, old) => {
            const [linkedCourseId = "", linkedAssignmentId = ""] = assignment.split("|");
            const linkedSectionId = state.courses.find(({ id }) => id === linkedCourseId)?.sections.find(({ lessons }) => lessons.some(({ id }) => id === linkedAssignmentId))?.id || "";
            // A time nobody could read ("after school") stays until a real one is picked.
            const timeRange = toTimeRange(start, end) || (toTimeFields(old.timeRange).start ? "" : old.timeRange) || "TBA";
            return { ...values, mentor: values.mentor || "DHIVE Teacher", badge: values.badge || "Live", timeRange, linkedCourseId, linkedSectionId, linkedAssignmentId };
        },
        added: "Session added. It is in every student’s week now."
    },
    articles: {
        path: CONTENT_PATHS.authorityArticles,
        isNewFirst: true,
        toItem: (values) => ({ role: "authority", avatar: "images/logo.png", meta: "DHIVE mentors", ...values, topic: values.topic || "Build Log", author: values.author || "DHIVE mentors", readTime: getReadTime(values.body) }),
        added: "Your article is live. It stands on top of the articles page."
    }
};

// Reads a form. If something is missing or a link is no link, it says so and returns null.
function readForm(form) {
    const values = {};
    for (const field of [...form.elements].filter(({ name }) => name)) {
        if (field.type === "checkbox") {
            values[field.name] = field.checked;
            continue;
        }
        const text = field.value.trim();
        const isLink = "link" in field.dataset;
        values[field.name] = isLink && text ? toLink(text) : text;
        if (!values[field.name] && (text || field.dataset.required)) {
            showProblem(form, field.name, text ? "That link does not look right. Copy it from the address bar of your browser." : field.dataset.required);
            return null;
        }
    }
    return values;
}

function openForm(form, values) {
    form.reset();
    [...form.elements].filter(({ name }) => name in values).forEach((field) => {
        if (field.type === "checkbox") field.checked = values[field.name];
        else field.value = values[field.name] ?? "";
    });
    form.querySelector(".form-message").textContent = "";
    form.closest("dialog").showModal();
}

function renderAssignmentChoices() {
    const groups = (state.courses || []).map((course) => ({
        title: course.title,
        options: getCourseItems(course).filter(({ item }) => isAssignmentContent(item)).map(({ item }) => `<option value="${escapeHtml(`${course.id}|${item.id}`)}">${escapeHtml(item.title)}</option>`)
    })).filter(({ options }) => options.length);
    $("eventsDialog").querySelector("select").innerHTML = `<option value="|">No assignment</option>${groups.map(({ title, options }) => `<optgroup label="${escapeHtml(title)}">${options.join("")}</optgroup>`).join("")}`;
}

function openEditor(name, item = null) {
    const dialog = $(`${name}Dialog`);
    editedItem = item;
    dialog.querySelectorAll("[data-new]").forEach((element) => { element.textContent = item ? element.dataset.old : element.dataset.new; });
    if (name === "events") renderAssignmentChoices();
    openForm(dialog.querySelector("form"), item ? (LISTS[name].toForm?.(item) || item) : name === "events" ? { assignment: "|" } : {});
}

function saveItem(event) {
    const form = event.target;
    const name = form.dataset.list;
    const { path, sort, check, isNewFirst, toItem, added } = LISTS[name];
    const values = readForm(form);
    const problem = values && check?.(values);
    if (problem) showProblem(form, ...problem);
    if (!values || problem) return;

    const old = editedItem || {};
    const item = { ...old, id: old.id || createClientId(), ...toItem(values, old) };
    saveWindow(form, async () => {
        // Always on top of the newest list, so what another teacher just saved stays.
        const items = state[name];
        const next = items.some(({ id }) => id === item.id) ? items.map((entry) => entry.id === item.id ? item : entry)
            : isNewFirst ? [item, ...items] : [...items, item];
        await saveContent(path, sort ? next.sort(sort) : next);
    }, editedItem ? "Changes saved" : added);
}

function deleteItem(name, item) {
    deleteAfterAsking(`Delete “${item.title}”?`, () => saveContent(LISTS[name].path, state[name].filter(({ id }) => id !== item.id)));
}

// ---------- rows ----------
function renderEntryButtons(name, { id, title }) {
    const data = `data-list="${name}" data-id="${escapeHtml(id)}"`;
    return `
        <div class="work-actions">
            <button type="button" class="btn btn-ghost" id="edit-${escapeHtml(id)}" data-do="edit" ${data} aria-label="Edit ${escapeHtml(title)}">Edit</button>
            <button type="button" class="btn btn-ghost" id="delete-${escapeHtml(id)}" data-do="delete" ${data} aria-label="Delete ${escapeHtml(title)}">Delete</button>
        </div>`;
}

function renderEmpty(title, text) {
    return `<li class="empty"><strong>${title}</strong>${text}</li>`;
}

function renderOverviewParts() {
    setHtml($("taskList"), state.tasks.map((task) => `
        <li><div><h3>${escapeHtml(task.title)}</h3><p class="note">${escapeHtml(task.description)}</p></div>${renderEntryButtons("tasks", task)}</li>`).join("")
        || renderEmpty("No tasks right now", "Add one and it waits on every student’s home page, with a box to tick."));

    const notice = state.announcement;
    const hasText = Boolean(notice?.title);
    $("editAnnouncement").textContent = hasText ? "Edit" : "Write one";
    setHtml($("notice"), hasText ? `
        <div class="notice${notice.isActive ? "" : " is-off"}">
            <img src="${escapeHtml(getOwnPicture(notice.imageUrl) || CLUB_PICTURE)}" alt="" width="240" height="135" loading="lazy" />
            <div>
                <h3>${escapeHtml(notice.title)}</h3>
                <p>${escapeHtml(notice.summary)}</p>
                <p class="note">${notice.isActive ? "Opens once for every student." : "Switched off. Students do not see it."}</p>
            </div>
        </div>` : `<p class="empty"><strong>Nothing to announce</strong>An announcement opens once for every student, with a picture and a button.</p>`);
}

function renderResources() {
    setHtml($("courseList"), (state.courses || []).map((course) => `
        <li>
            <img src="${escapeHtml(getCoursePicture(course))}" alt="" width="176" height="99" loading="lazy" />
            <div><h3>${escapeHtml(course.title)}</h3><p class="note">${escapeHtml([course.playlistLabel, course.lessonCount, !isOwnCourse(course.courseUrl) && "on another site"].filter(Boolean).join(" · "))}</p></div>
            <div class="work-actions">
                <button type="button" class="btn btn-ghost" id="delete-${escapeHtml(course.id)}" data-do="delete-course" data-id="${escapeHtml(course.id)}" aria-label="Delete ${escapeHtml(course.title)}">Delete</button>
                <a class="btn" id="edit-${escapeHtml(course.id)}" href="teacher-course-player.html?courseId=${encodeURIComponent(course.id)}" aria-label="Edit lessons of ${escapeHtml(course.title)}">Edit lessons${getIcon("right")}</a>
            </div>
        </li>`).join("") || renderEmpty("No courses yet", "Add one with a video from YouTube."));
    setHtml($("resourceList"), state.resources.map((resource) => `
        <li><div><h3>${escapeHtml(resource.title)}</h3><p>${escapeHtml(resource.description)}</p><p class="note">${escapeHtml([resource.badge, resource.meta, resource.footerLeft].filter(Boolean).join(" · "))}</p></div>${renderEntryButtons("resources", resource)}</li>`).join("")
        || renderEmpty("Nothing here yet", "Add a link that helps students learn."));
}

function renderEvents() {
    renderAgenda({
        list: $("agenda"),
        tabs: $("eventTabs"),
        events: state.events,
        view: eventView,
        query: $("eventSearch").value,
        getButton: (event) => renderEntryButtons("events", event)
    });
}

function renderProjects() {
    setHtml($("projectList"), (state.projects || []).map(({ id, title, summary, ownerName, ownerAvatar, category, isFeatured, projectLink, likesCount }) => `
        <li>
            <div>
                <h2>${escapeHtml(title)}</h2>
                <p>${escapeHtml(summary)}</p>
                <div class="makers">${getFace(ownerAvatar, 28)}<span>${escapeHtml(ownerName)}</span><span class="note">${escapeHtml([isFeatured && "Stands on top", category, `${likesCount} like${likesCount === 1 ? "" : "s"}`].filter(Boolean).join(" · "))}</span></div>
            </div>
            <div class="work-actions">
                <button type="button" class="btn btn-ghost" id="delete-${escapeHtml(id)}" data-do="delete-project" data-id="${escapeHtml(id)}" aria-label="Delete ${escapeHtml(title)}">Delete</button>
                ${projectLink ? `<a class="btn" id="open-${escapeHtml(id)}" href="${escapeHtml(projectLink)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${escapeHtml(title)}">Open project${getIcon("open")}</a>` : ""}
            </div>
        </li>`).join("") || renderEmpty(state.projects ? "No projects yet" : "Loading projects…", state.projects ? "Add one to show students what is possible." : ""));
}

function renderArticles() {
    setHtml($("articleList"), state.articles.map((article, index) => `
        <li>
            <div>
                <h2>${escapeHtml(article.title)}</h2>
                <p>${escapeHtml(article.summary)}</p>
                <div class="makers">${getFace(article.avatar || "images/logo.png", 28)}<span>${escapeHtml(article.author)}</span><span class="note">${escapeHtml([!index && "Stands on top", article.topic, article.readTime].filter(Boolean).join(" · "))}</span></div>
            </div>
            ${renderEntryButtons("articles", article)}
        </li>`).join("") || renderEmpty("No articles yet", "Write the first one. Students read it before anything else."));
}

function render() {
    people = getPeople({ students: state.students || [], courses: state.courses || [], projects: state.projects || [] });
    work = getWork(people);
    waiting = getWaiting({ work, requests: getPendingCollaborationRequests(state.collaboration), questions: state.questions, uid: me.uid });
    if (state.students) renderWaiting();
    renderStudents();
    renderStudentWindow();
    renderOverviewParts();
    renderResources();
    renderEvents();
    renderProjects();
    renderArticles();
}

// ---------- announcement, course and project ----------
function openAnnouncement() {
    const { imageUrl, ...notice } = state.announcement;
    openForm($("announcementForm"), { ...notice, imageUrl: getOwnPicture(imageUrl), isActive: notice.isActive || !notice.title });
}

function saveAnnouncement(event) {
    const values = readForm(event.target);
    if (!values) return;
    saveWindow(event.target, () => saveContent(CONTENT_PATHS.dashboardAnnouncement, {
        ...state.announcement,
        ...values,
        ctaLabel: values.ctaLabel || "Open details",
        updatedAt: new Date().toISOString()
    }), values.isActive ? "Saved. Students see it when they open DHIVE." : "Saved. Students do not see it.");
}

function saveCourse(event) {
    const form = event.target;
    const values = readForm(form);
    if (!values) return;
    if (!values.playerEmbedUrl && !values.courseUrl) {
        showProblem(form, "playerEmbedUrl", "Add the link to the first video, for example from YouTube.");
        return;
    }
    const id = createClientId();
    const embedUrl = values.playerEmbedUrl && normalizeEmbedUrl(values.playerEmbedUrl);
    saveWindow(form, async () => {
        await saveContent(CONTENT_PATHS.videoCourses, [{
            id,
            title: values.title,
            description: values.description,
            playlistLabel: values.playlistLabel || "DHIVE course",
            accessLabel: "FREE",
            authorsLine: "By DHIVE mentors",
            overviewParagraphs: [values.description],
            sessionNotes: [],
            imageUrl: "",
            mentorAvatars: [],
            ctaLabel: "Start course",
            courseUrl: values.courseUrl || "course-player.html",
            playerEmbedUrl: embedUrl,
            sections: embedUrl ? [{ id: "section-1", title: "Getting started", lessons: [{ id: `lesson-${createClientId()}`, type: "video", title: values.title, videoUrl: embedUrl }] }] : []
        }, ...state.courses]);
        if (embedUrl) window.location.href = `teacher-course-player.html?courseId=${encodeURIComponent(id)}`;
    }, "Course added. Students can see it now.");
}

function saveProject(event) {
    const values = readForm(event.target);
    if (!values) return;
    saveWindow(event.target, () => createProject({
        ...values,
        category: values.category || "Student Build",
        ownerName: me.name,
        ownerAvatar: me.avatar,
        collaboratorAvatars: [me.avatar],
        badge: "Teacher Spotlight",
        status: "Spotlight",
        isFeatured: true
    }), "Project added. It stands above all others now.");
}

// ---------- page ----------
const actions = {
    "show-list": () => $("listDialog").showModal(),
    check: openCheck,
    pick: (id) => {
        pickedId = id;
        $("listDialog").close();
        renderWaiting();
        $("nowTitle").focus();
    },
    answer: (id) => {
        $("listDialog").close();
        window.location.hash = "community";
        showPanel(); // now, not when the browser reports the new address: a hidden question cannot take the focus
        community.showQuestion(waiting.find((item) => item.id === id).questionId);
    },
    accepted: (id, button) => answerRequest(id, "accepted", button),
    declined: (id, button) => answerRequest(id, "declined", button),
    student: openStudent,
    add: (id, { dataset }) => openEditor(dataset.list),
    edit: (id, { dataset }) => openEditor(dataset.list, state[dataset.list].find((item) => item.id === id)),
    delete: (id, { dataset }) => deleteItem(dataset.list, state[dataset.list].find((item) => item.id === id)),
    "add-session": () => openEditor("events"),
    "edit-announcement": openAnnouncement,
    "add-course": () => openForm($("courseForm"), {}),
    "delete-course": (id) => {
        const { title } = state.courses.find((course) => course.id === id);
        deleteAfterAsking(`Delete “${title}”?`, () => saveContent(CONTENT_PATHS.videoCourses, state.courses.filter((course) => course.id !== id)), "All its lessons and what students did in them go too. This cannot be undone.");
    },
    "add-project": () => openForm($("projectForm"), {}),
    "delete-project": (id) => deleteAfterAsking(`Delete “${state.projects.find((project) => project.id === id).title}”?`, () => deleteProject(id))
};

document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-do]");
    if (button && state.announcement && state.courses) actions[button.dataset.do](button.dataset.id, button);
});
document.querySelectorAll("form[data-list], #announcementForm, #courseForm, #projectForm").forEach((form) => {
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        ({ announcementForm: saveAnnouncement, courseForm: saveCourse, projectForm: saveProject }[form.id] || saveItem)(event);
    });
});
$("workForm").addEventListener("submit", saveCheck);
$("studentForm").addEventListener("submit", saveStudent);
$("studentSearch").addEventListener("input", renderStudents);
$("eventSearch").addEventListener("input", renderEvents);
$("eventTabs").addEventListener("click", (event) => {
    const button = event.target.closest("[data-view]");
    if (!button) return;
    eventView = button.dataset.view;
    renderEvents();
});
$("formatBar").addEventListener("click", (event) => {
    const button = event.target.closest("[data-format]");
    if (button) applyMarkdownFormat($("articleBody"), button.dataset.format);
});
window.addEventListener("hashchange", showPanel);
showPanel();
tide.show(CALM_WATER, 4);

function attachWatchers() {
    const update = (key, normalize = (value) => value) => (value) => {
        state[key] = normalize(value);
        render();
    };
    // An old entry without an id gets one, so it can be edited and is not lost when the list is saved.
    const toList = (value) => Object.values(value || {}).filter(Boolean).map((item) => item.id ? item : { ...item, id: createClientId() });

    watchStudents(update("students"), () => {
        hasFailed = true;
        $("nowTitle").textContent = "We could not load your students";
        $("nowText").textContent = "Check your internet and reload the page.";
        renderStudents();
    });
    watchProjects(update("projects"));
    watchContentRecords(CONTENT_PATHS.askForgeQuestions, update("questions"));
    watchContent(CONTENT_PATHS.videoCourses, DEFAULT_VIDEO_COURSES, update("courses", (value) => normalizeCourses(value, DEFAULT_VIDEO_COURSES)));
    watchContent(CONTENT_PATHS.overviewTasks, DEFAULT_OVERVIEW_TASKS, update("tasks", toList));
    watchContent(CONTENT_PATHS.resources, DEFAULT_RESOURCES, update("resources", toList));
    watchContent(CONTENT_PATHS.events, DEFAULT_EVENTS, update("events", toList));
    watchContent(CONTENT_PATHS.authorityArticles, DEFAULT_AUTHORITY_ARTICLES, update("articles", toList));
    watchContent(CONTENT_PATHS.dashboardAnnouncement, DEFAULT_DASHBOARD_ANNOUNCEMENT, update("announcement", (value) => ({ ...DEFAULT_DASHBOARD_ANNOUNCEMENT, ...value })));
    watchCollaborationInbox(me.uid, () => {
        loadRequests().catch((error) => console.error("Unable to load team requests:", error));
    });
}

onAuthStateChanged(auth, async (user) => {
    if (!(await guardTeacherPortal(user)) || me) return;
    me = { uid: user.uid, email: user.email || "", name: getDisplayName(user, "DHIVE Teacher"), avatar: user.photoURL || "images/logo.png" };
    community = mountCommunityExperience({ root: $("communityRoot"), user, role: "teacher" });
    attachWatchers();
});
