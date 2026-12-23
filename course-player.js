import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import {
    CONTENT_PATHS,
    DEFAULT_VIDEO_COURSES,
    auth,
    escapeHtml,
    normalizeWebUrl,
    safeUrl,
    updateStudentProfile,
    watchContent,
    watchStudentProfile
} from "./portal-data.js";
import {
    getCourseItems,
    getDepth,
    getNextItem,
    isAssignmentContent,
    isCourseContentCompleted,
    normalizeCourses,
    setCourseContentCompletion,
    syncProfileCourseStats
} from "./course-content.js";
import { getAssignments } from "./home-items.js";
import { addDepth, getIcon, guardStudentPortal, setHtml, showToast, whileBusy } from "./account-access.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(window.location.search);
const foldedSections = new Set();

let uid = "";
let courses = null;
let profile = null;
let courseId = params.get("courseId");
let lessonId = params.get("contentId");

function getList(tag, lines) {
    return lines.length ? `<${tag}>${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</${tag}>` : "";
}

function isDone(course, item) {
    return isCourseContentCompleted(profile, course.id, item.id);
}

// Everything the page shows about the open lesson, or null if there is no course.
function getOpenLesson() {
    const course = courses.find(({ id }) => id === courseId) || courses[0];
    if (!course) return null;
    const items = getCourseItems(course).map(({ item }) => item);
    // No lesson asked for: go on where the student stopped.
    const item = items.find(({ id }) => id === lessonId) || getNextItem(course, profile) || items[0];
    return { course, items, item, next: items[items.indexOf(item) + 1] };
}

// "due tomorrow" or "waiting for your teacher", in the same words as on the home page
function getAssignment(course, item) {
    const state = getAssignments({ courses: [course], profile, user: auth.currentUser }, new Date()).find(({ id }) => id === `assignment:${item.id}`);
    return { ...state, note: state.status[0].toUpperCase() + state.status.slice(1) };
}

// ---------- drawing ----------
function renderActions({ course, item, next }, assignment) {
    const isFinished = isDone(course, item) || assignment?.isWaiting;
    const nextLook = isFinished ? " btn-primary" : "";
    return [
        !assignment && (isFinished
            ? `<button type="button" class="btn btn-large" id="doneButton" aria-label="Done. Press to mark it as not done">${getIcon("check")}Done</button>`
            : `<button type="button" class="btn btn-primary btn-large" id="doneButton">Mark as done</button>`),
        next ? `<button type="button" class="btn btn-large${nextLook}" id="nextButton" data-lesson="${escapeHtml(next.id)}">Next${getIcon("right")}</button>`
            : isFinished && `<a class="btn btn-primary btn-large" href="video-courses.html">More courses</a>`
    ].filter(Boolean).join("");
}

function renderLessonList({ course, items, item }) {
    const done = items.filter((entry) => isDone(course, entry)).length;
    return `
        <h2>${escapeHtml(course.title)}</h2>
        <p class="note">${done} of ${items.length} done</p>
        ${course.sections.map((section) => `
        <details data-section="${escapeHtml(section.id)}"${foldedSections.has(section.id) ? "" : " open"}>
            <summary id="section-${escapeHtml(section.id)}">${getIcon("right")}${escapeHtml(section.title)}</summary>
            <ul>${section.lessons.map((entry) => `
                <li><button type="button" class="lesson${isDone(course, entry) ? " is-done" : ""}" id="lesson-${escapeHtml(entry.id)}" data-lesson="${escapeHtml(entry.id)}" aria-current="${entry === item}">
                    ${getIcon(isDone(course, entry) ? "check" : isAssignmentContent(entry) ? "tasks" : "play")}
                    <span>${escapeHtml(entry.title)}${isDone(course, entry) ? `<span class="sr-only">, done</span>` : ""}
                        <span class="note">${escapeHtml(isAssignmentContent(entry) ? getAssignment(course, entry).note : entry.duration)}</span></span>
                </button></li>`).join("") || `<li class="note">Nothing in here yet.</li>`}
            </ul>
        </details>`).join("")}`;
}

function renderVideoText({ course, item }) {
    const summary = item.aiSummary || item.summary;
    return `
        ${summary ? `<p>${escapeHtml(summary)}</p>` : ""}
        ${getList("ul", item.aiKeyPoints)}
        ${course.sessionNotes.length ? `<h2>Notes from your mentor</h2>${getList("ul", course.sessionNotes)}` : ""}
        <h2>About this course</h2>
        ${course.overviewParagraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join("")}
        <p class="note">${escapeHtml(course.authorsLine)}</p>`;
}

function renderAssignmentText({ item }, assignment) {
    const own = profile.assignments.find(({ id }) => id === item.id) || {};
    const link = safeUrl(own.submissionUrl, "");
    const sent = own.submittedAt && new Date(own.submittedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long" });
    const brief = `
        ${item.summary ? `<p>${escapeHtml(item.summary)}</p>` : ""}
        ${item.instructions.length ? `<h2>What to do</h2>${getList("ol", item.instructions)}` : ""}`;
    if (assignment.isDone) {
        return `${brief}
            <h2>Your teacher checked it</h2>
            <p>${own.awardedPoints ? `You got ${escapeHtml(own.awardedPoints)}${item.points ? ` of ${escapeHtml(item.points)}` : ""} points.` : "It counts as done."}</p>
            ${own.teacherFeedback ? `<blockquote><p>${escapeHtml(own.teacherFeedback)}</p></blockquote>` : ""}
            ${link ? `<p><a href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">Open your work</a></p>` : ""}`;
    }
    return `${brief}
        <form class="form" id="handInForm" novalidate>
            <h2>${assignment.isWaiting ? "You handed it in" : "Hand in your work"}</h2>
            <p>${assignment.isWaiting ? `Sent${sent ? ` on ${sent}` : ""}. You can change the link until your teacher has checked it.` : "Send a link. Open it in a private window first, to see if your teacher can open it too."}</p>
            <label>Link to your work <input type="text" inputmode="url" name="link" value="${escapeHtml(link)}" placeholder="github.com/you/project…" autocomplete="off" spellcheck="false" /></label>
            <p class="form-message" id="handInMessage" role="alert"></p>
            <div class="window-actions"><button type="submit" class="btn${assignment.isWaiting ? "" : " btn-primary"}" id="handInButton">${assignment.isWaiting ? "Change the link" : "Hand in"}</button></div>
        </form>`;
}

function render() {
    if (!courses || !profile) return;
    const open = getOpenLesson();
    if (!open?.item) {
        $("lessonTitle").textContent = open ? open.course.title : "No courses yet";
        $("lessonFacts").textContent = open ? "Your mentor has not added a lesson yet." : "They show up here as soon as a mentor adds one.";
        return;
    }

    const { course, item } = open;
    courseId = course.id;
    lessonId = item.id;
    window.history.replaceState(null, "", `?${new URLSearchParams({ courseId, contentId: lessonId })}`);
    document.title = `${item.title} - DHIVE`;

    const assignment = isAssignmentContent(item) ? getAssignment(course, item) : null;
    $("lessonTitle").textContent = item.title;
    $("lessonFacts").textContent = `${course.title} · ${assignment ? [assignment.note, !assignment.isDone && item.points && `${item.points} points`].filter(Boolean).join(" · ") : item.duration}`;
    setHtml($("lessonActions"), renderActions(open, assignment));
    setHtml($("lessonList"), renderLessonList(open));
    setHtml($("lessonText"), assignment ? renderAssignmentText(open, assignment) : renderVideoText(open));
    $("screen").hidden = Boolean(assignment);
    // The title stays out of it: any change in here would start the video again.
    setHtml($("screen"), assignment ? "" : `<iframe src="${escapeHtml(item.videoUrl)}" title="Lesson video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`);
}

// ---------- saving ----------
// Also runs when a teacher checks the work while this page is open.
function setProfile(next) {
    if (profile && courses) addDepth(getDepth(next, courses).metres - getDepth(profile, courses).metres);
    profile = next;
    render();
}

async function saveProfile(change) {
    setProfile(await updateStudentProfile(uid, (latest) => syncProfileCourseStats(change(latest), courses)));
}

async function toggleDone(button) {
    const { course, items, item } = getOpenLesson();
    const wasDone = isDone(course, item);
    const before = getDepth(profile, courses).metres;
    try {
        await whileBusy(button, () => saveProfile((latest) => setCourseContentCompletion(latest, course.id, item, !wasDone)));
    } catch (error) {
        console.error("Unable to save the lesson:", error);
        showToast("That did not save. Check your internet and try again.");
        return;
    }
    const metres = getDepth(profile, courses).metres - before;
    showToast(wasDone ? "Marked as not done"
        : `${items.every((entry) => isDone(course, entry)) ? `You finished ${course.title}` : "Lesson done"}. You are ${metres} m deeper.`);
}

async function handIn(event) {
    event.preventDefault();
    const { course, item } = getOpenLesson();
    const field = event.target.elements.link;
    const submissionUrl = normalizeWebUrl(field.value);
    if (!submissionUrl) {
        $("handInMessage").textContent = "That is not a full link. It looks like github.com/you/project.";
        field.focus();
        return;
    }
    try {
        await whileBusy($("handInButton"), () => saveProfile((latest) => ({
            ...latest,
            assignments: [...latest.assignments.filter((entry) => (entry.id || entry.title) !== item.id), {
                id: item.id,
                title: item.title,
                source: "course-assignment",
                courseId: course.id,
                courseTitle: course.title,
                sectionId: course.sections.find(({ lessons }) => lessons.includes(item)).id,
                tag: item.tag,
                points: item.points,
                status: "submitted",
                reviewStatus: "submitted",
                submissionUrl,
                submittedAt: new Date().toISOString(),
                reviewedAt: "",
                verifiedByTeacher: false,
                awardedPoints: 0,
                teacherFeedback: ""
            }]
        })));
        showToast("Handed in. Your teacher can see it now.");
    } catch (error) {
        console.error("Unable to hand in the work:", error);
        $("handInMessage").textContent = "That did not send. Check your internet and try again.";
    }
}

// ---------- page ----------
document.querySelector("main").addEventListener("click", (event) => {
    const button = event.target.closest("[data-lesson], #doneButton");
    if (!button) return;
    if (button.id === "doneButton") {
        toggleDone(button);
        return;
    }
    lessonId = button.dataset.lesson;
    render();
    window.scrollTo(0, 0);
});
$("lessonText").addEventListener("submit", handIn);
$("lessonList").addEventListener("toggle", ({ target }) => {
    foldedSections[target.open ? "delete" : "add"](target.dataset.section);
}, true);

onAuthStateChanged(auth, async (user) => {
    if (!(await guardStudentPortal(user)) || uid) return;
    uid = user.uid;
    watchStudentProfile(uid, setProfile);
    watchContent(CONTENT_PATHS.videoCourses, DEFAULT_VIDEO_COURSES, (saved) => {
        courses = normalizeCourses(saved, DEFAULT_VIDEO_COURSES);
        render();
    });
});
