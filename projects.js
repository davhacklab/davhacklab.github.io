import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import {
    auth,
    createProject,
    deleteProject,
    escapeHtml,
    formatCompactCount,
    getDisplayName,
    likeProject,
    normalizeWebUrl,
    watchProjects
} from "./portal-data.js";
import {
    EMPTY_COLLABORATION_STATE,
    findSentCollaborationRequest,
    getPendingCollaborationRequests,
    loadOpenCollaborators,
    loadUserCollaborationState,
    respondToCollaborationRequest,
    sendCollaborationRequest,
    setOpenToCollaborate
} from "./collaboration-state.js";
import { deleteAfterAsking, getFace, getIcon, guardStudentPortal, readStorage, saveWindow, setHtml, showProblem, showToast, whileBusy, writeStorage } from "./account-access.js";

const $ = (id) => document.getElementById(id);
const SAVED_KEY = "hacklab.favoriteProjects";
const DRAFT_KEY = "hacklab.projects.uploadDraft";
const SEARCH_FROM = 8; // people
const form = $("projectForm");
const fields = form.elements;
const saved = new Set([readStorage(SAVED_KEY)].flat().filter((id) => typeof id === "string"));
const joinNames = new Intl.ListFormat("en");

let me = null;
let projects = null;
let hasFailed = false;
let view = "all";
let team = EMPTY_COLLABORATION_STATE;
let openPeople = [];
let chosenPartners = [];

function isMine(project) {
    return project.ownerId === me.uid || project.collaboratorIds.includes(me.uid);
}

// ---------- the list ----------
function renderTabs() {
    const counts = new Map();
    projects.forEach(({ category }) => counts.set(category, (counts.get(category) || 0) + 1));
    const kinds = [...counts].sort((left, right) => right[1] - left[1]).slice(0, 4);
    const tabs = [
        ["all", "All"],
        ...(projects.some((project) => project.isFeatured) ? [["featured", "Featured"]] : []),
        ...kinds.map(([kind]) => [`kind:${kind}`, kind]),
        ["mine", "Yours"],
        ["saved", "Saved"]
    ];
    setHtml($("projectTabs"), tabs.map(([id, label], index) => `
        <button type="button" id="view-${index}" data-view="${escapeHtml(id)}" aria-pressed="${view === id}"${view === id ? ' class="active"' : ""}>${escapeHtml(label)}</button>`).join(""));
}

function getShown() {
    const query = $("projectSearch").value.trim().toLowerCase();
    return projects.filter((project) => {
        const isInView = view === "all"
            || view === `kind:${project.category}`
            || (view === "featured" && project.isFeatured)
            || (view === "mine" && isMine(project))
            || (view === "saved" && saved.has(project.id));
        return isInView && [project.title, project.summary, project.ownerName, project.category, ...project.collaboratorNames].join(" ").toLowerCase().includes(query);
    });
}

function getEmptyText() {
    if (hasFailed) return ["We could not load the projects", "Check your internet and reload the page."];
    if (!projects) return ["Loading projects…", ""];
    if ($("projectSearch").value.trim()) return ["No project matches your search", "Try a shorter word."];
    if (view === "mine") return ["You have not added a project yet", "It can be small. If it opens in a browser, it counts."];
    if (view === "saved") return ["Nothing saved yet", "Press the bookmark beside a project to find it here again."];
    return ["No projects yet", "Built something? Be the first to add it."];
}

function renderProject(project) {
    const { id, title, projectLink } = project;
    const link = projectLink && `href="${escapeHtml(projectLink)}" target="_blank" rel="noopener noreferrer"`;
    const isLiked = Boolean(project.likes[me.uid]);
    const isSaved = saved.has(id);
    const partners = project.collaboratorNames.filter((name) => name !== project.ownerName);
    const faces = project.collaboratorAvatars.length ? project.collaboratorAvatars : [project.ownerAvatar];
    const host = projectLink && new URL(projectLink, window.location.href).hostname.replace(/^www\./, "");
    return `
        <li>
            <div>
                <h2>${link ? `<a id="title-${escapeHtml(id)}" ${link}>${escapeHtml(title)}</a>` : escapeHtml(title)}</h2>
                <p>${escapeHtml(project.summary)}</p>
                <div class="makers">
                    ${faces.slice(0, 4).map((face) => getFace(face, 28)).join("")}
                    <span>${escapeHtml(project.ownerName)}${partners.length ? ` with ${escapeHtml(joinNames.format(partners))}` : ""}</span>
                    <span class="note">${escapeHtml([project.category, host].filter(Boolean).join(" · "))}</span>
                </div>
            </div>
            <div class="work-actions">
                <button type="button" class="btn btn-ghost" id="like-${escapeHtml(id)}" data-action="like" data-id="${escapeHtml(id)}" aria-pressed="${isLiked}" aria-label="Like ${escapeHtml(title)}, ${project.likesCount} so far">${getIcon("heart")}${formatCompactCount(project.likesCount)}</button>
                <button type="button" class="btn btn-ghost btn-icon" id="save-${escapeHtml(id)}" data-action="save" data-id="${escapeHtml(id)}" aria-pressed="${isSaved}" aria-label="Save ${escapeHtml(title)}">${getIcon("bookmark")}</button>
                ${project.ownerId === me.uid ? `<button type="button" class="btn btn-ghost" id="delete-${escapeHtml(id)}" data-action="delete" data-id="${escapeHtml(id)}">Delete</button>` : ""}
                ${link ? `<a class="btn" id="open-${escapeHtml(id)}" ${link}>Open project${getIcon("open")}</a>` : ""}
            </div>
        </li>`;
}

function renderProjects() {
    if (!me) return;
    if (projects) renderTabs();
    const [title, text] = getEmptyText();
    setHtml($("projectList"), (projects ? getShown() : []).map(renderProject).join("") || `<li class="empty"><strong>${title}</strong>${text}</li>`);
}

async function toggleLike(project) {
    try {
        await likeProject(project.id, !project.likes[me.uid]);
    } catch (error) {
        console.error("Unable to like the project:", error);
        showToast("Your like did not save. Please try again.");
    }
}

function toggleSaved({ id }) {
    if (!saved.delete(id)) saved.add(id);
    writeStorage(SAVED_KEY, [...saved]);
    renderProjects();
}

function removeProject({ id, title }) {
    deleteAfterAsking(`Delete “${title}”?`, () => deleteProject(id));
}

// ---------- people ----------
// People who asked you come first, then your partners, then everyone who is open to team up.
function getPeople() {
    const people = new Map();
    const add = (id, person) => {
        if (id && id !== me.uid && !people.has(id)) people.set(id, { id, ...person });
    };
    getPendingCollaborationRequests(team).forEach((request) => add(request.fromUserId, {
        name: request.fromUserName,
        avatar: request.fromUserAvatar,
        note: request.projectTitle ? `Asks you to join “${request.projectTitle}”` : "Asks you to team up",
        action: "accept",
        label: "Accept"
    }));
    team.contacts.forEach((contact) => add(contact.userId, { name: contact.name, avatar: contact.avatar, email: contact.email, note: "Your partner" }));
    openPeople.forEach(({ userId, name, avatar }) => {
        const project = (projects || []).find(({ ownerId, collaboratorIds }) => ownerId === userId || collaboratorIds.includes(userId));
        const asked = findSentCollaborationRequest(team, userId)?.status;
        add(userId, {
            name,
            avatar,
            note: asked === "pending" ? "You asked. Waiting for an answer." : project ? `Built “${project.title}”` : "Ready for a new project",
            action: asked === "pending" ? "" : "ask",
            label: asked === "declined" ? "Ask again" : "Ask"
        });
    });
    return [...people.values()].map((person) => ({ ...person, name: person.name || "DHIVE member" }));
}

function renderPeople() {
    if (!me) return;
    $("openToTeam").checked = team.isOpenToCollaborate;
    const people = getPeople();
    const query = $("peopleSearch").value.trim().toLowerCase();
    $("peopleSearchField").hidden = people.length <= SEARCH_FROM;
    setHtml($("peopleList"), people.filter(({ name, note }) => `${name} ${note}`.toLowerCase().includes(query)).map((person) => `
        <li>
            ${getFace(person.avatar, 40)}
            <div><strong>${escapeHtml(person.name)}</strong>${person.email
                ? `<a class="note" href="mailto:${escapeHtml(person.email)}">${escapeHtml(person.email)}</a>`
                : `<span class="note">${escapeHtml(person.note)}</span>`}</div>
            ${person.action ? `<button type="button" class="btn" id="team-${escapeHtml(person.id)}" data-action="${person.action}" data-id="${escapeHtml(person.id)}" aria-label="${person.label}: ${escapeHtml(person.name)}">${person.label}</button>` : ""}
        </li>`).join("")
        || `<li class="empty">${query ? "Nobody with that name." : "Nobody is open right now. Switch yourself on and be the first."}</li>`);
}

async function loadTeam() {
    [team, openPeople] = await Promise.all([loadUserCollaborationState(), loadOpenCollaborators()]);
    renderPeople();
    renderPartnerChoices();
}

async function askPerson(person) {
    const draft = readForm();
    await sendCollaborationRequest({
        fromIdentity: me,
        toIdentity: { uid: person.id, name: person.name, avatar: person.avatar || "images/avatar.png" },
        // Only a project that is being written down is worth naming in the request.
        lane: draft.title ? draft.kind : "",
        projectTitle: draft.title
    });
    showToast(`${person.name} will see your request on their home page`);
}

async function acceptPerson(person) {
    await respondToCollaborationRequest({ fromUserId: person.id, decision: "accepted" });
    showToast(`You and ${person.name} are partners now`);
}

async function answerPerson(button) {
    const person = getPeople().find(({ id }) => id === button.dataset.id);
    try {
        await whileBusy(button, async () => {
            await (button.dataset.action === "accept" ? acceptPerson : askPerson)(person);
            await loadTeam();
        });
    } catch (error) {
        console.error("Unable to save the team request:", error);
        showToast(error.notice || "That did not work. Please try again.");
    }
}

async function toggleOpenToTeam(event) {
    const isOpen = event.target.checked;
    try {
        await setOpenToCollaborate(me, isOpen);
        team = { ...team, isOpenToCollaborate: isOpen };
        showToast(isOpen ? "Others can find you now" : "You are hidden from the list");
    } catch (error) {
        console.error("Unable to change the team-up switch:", error);
        showToast(error.notice || "That did not save. Please try again.");
        event.target.checked = !isOpen;
    }
}

// ---------- the form ----------
function readForm() {
    const values = new FormData(form);
    const read = (name) => String(values.get(name) || "").replace(/\s+/g, " ").trim();
    return {
        title: read("title"),
        summary: String(values.get("summary")).trim(),
        projectLink: read("projectLink"),
        kind: read("kind") || read("ownKind"),
        partners: values.getAll("partner")
    };
}

function showOwnKind() {
    $("ownKindField").hidden = fields.kind.value !== "";
}

function saveDraft() {
    const { title, summary, projectLink, kind, partners } = readForm();
    chosenPartners = partners;
    writeStorage(DRAFT_KEY, { title, summary, projectLink, selectedLane: kind, customLane: fields.ownKind.value, selectedCollaborators: partners });
    showOwnKind();
}

function restoreDraft() {
    const draft = readStorage(DRAFT_KEY);
    ["title", "summary", "projectLink"].forEach((name) => { fields[name].value = draft[name] || ""; });
    fields.ownKind.value = draft.customLane || "";
    const kinds = [...fields.kind].map((radio) => radio.value);
    fields.kind.value = kinds.includes(draft.selectedLane) ? draft.selectedLane : draft.customLane ? "" : "UI/UX";
    chosenPartners = (draft.selectedCollaborators || []).map((partner) => partner.id || partner);
    showOwnKind();
}

function renderPartnerChoices() {
    $("partnerHint").hidden = team.contacts.length > 0;
    $("partnerChoices").innerHTML = team.contacts.map(({ userId, name, avatar }) => `
        <label><input type="checkbox" name="partner" value="${escapeHtml(userId)}"${chosenPartners.includes(userId) ? " checked" : ""} /><span>${getFace(avatar, 24)}${escapeHtml(name || "DHIVE member")}</span></label>`).join("");
}

function openForm() {
    if (!me || $("projectDialog").open) return;
    $("projectMessage").textContent = "";
    $("projectDialog").showModal();
}

function submitProject(event) {
    event.preventDefault();
    const { title, summary, projectLink, kind, partners } = readForm();
    const url = normalizeWebUrl(projectLink);
    const problem = !title ? ["title", "Give your project a name."]
        : !summary ? ["summary", "Say in one or two sentences what it does."]
            : !url ? ["projectLink", "Add a link that opens your project, for example your-project.com."]
                : !kind ? ["ownKind", "Say what kind of project it is."] : null;
    if (problem) {
        showProblem(form, ...problem);
        return;
    }

    const makers = [me, ...team.contacts.filter(({ userId }) => partners.includes(userId))];
    saveWindow(form, async () => {
        await createProject({
            ownerName: me.name,
            ownerAvatar: me.avatar,
            collaboratorIds: makers.map((maker) => maker.uid || maker.userId),
            collaboratorNames: makers.map((maker) => maker.name),
            collaboratorAvatars: makers.map((maker) => maker.avatar || "images/avatar.png"),
            title,
            summary,
            category: kind,
            badge: "Live",
            status: makers.length > 1 ? "Collab Live Demo" : "Live Demo",
            projectLink: url
        });
        writeStorage(DRAFT_KEY, {});
        restoreDraft();
        renderPartnerChoices();
        view = "mine";
        $("projectSearch").value = "";
        renderProjects();
    }, "Your project is live. Everyone can open it now.");
}

// ---------- page ----------
$("projectTabs").addEventListener("click", (event) => {
    const button = event.target.closest("[data-view]");
    if (!button) return;
    view = button.dataset.view;
    renderProjects();
});
$("projectSearch").addEventListener("input", renderProjects);
$("projectList").addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    const project = button && projects.find(({ id }) => id === button.dataset.id);
    if (project) ({ like: toggleLike, save: toggleSaved, delete: removeProject })[button.dataset.action](project);
});
$("peopleSearch").addEventListener("input", renderPeople);
$("peopleList").addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (button) answerPerson(button);
});
$("openToTeam").addEventListener("change", toggleOpenToTeam);
$("addProject").addEventListener("click", openForm);
form.addEventListener("input", saveDraft);
form.addEventListener("submit", submitProject);
restoreDraft();

onAuthStateChanged(auth, async (user) => {
    if (!(await guardStudentPortal(user)) || me) return;

    me = { uid: user.uid, name: getDisplayName(user, "Student"), email: user.email || "", avatar: user.photoURL || "images/avatar.png" };
    renderProjects();
    watchProjects((value) => {
        projects = value;
        renderProjects();
        renderPeople();
    }, () => {
        hasFailed = true;
        renderProjects();
    });
    // The landing page links here with "Submit your build".
    if (window.location.hash === "#submitModal") openForm();
    try {
        await loadTeam();
    } catch (error) {
        console.error("Unable to load the team list:", error);
        $("peopleList").innerHTML = '<li class="empty">We could not load the list. Reload the page to try again.</li>';
    }
});
