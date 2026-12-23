import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import {
    CONTENT_PATHS,
    DEFAULT_VIDEO_COURSES,
    auth,
    createClientId,
    escapeHtml,
    formatCompactDate,
    getOwnPicture,
    normalizeWebUrl,
    saveContent,
    watchContent
} from "./portal-data.js";
import { getCoursePicture, isAssignmentContent, isOwnCourse, normalizeCourses, normalizeEmbedUrl } from "./course-content.js";
import { deleteAfterAsking, getIcon, guardTeacherPortal, saveWindow, setHtml, showProblem } from "./account-access.js";

const $ = (id) => document.getElementById(id);
const DETAILS = ["title", "description", "playlistLabel", "authorsLine", "ctaLabel", "playerEmbedUrl"];
const lessonForm = $("lessonForm");
const lessonFields = lessonForm.elements;
const detailsFields = $("detailsForm").elements;

let courses = null;
let courseId = new URLSearchParams(window.location.search).get("courseId");
let editedLesson = null;
let editedSectionId = "";

function getCourse() {
    return courses.find(({ id }) => id === courseId) || courses[0];
}

function getLines(text) {
    return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

function countLessons({ lessons }) {
    return `${lessons.length} lesson${lessons.length === 1 ? "" : "s"}`;
}

// ---------- drawing ----------
function renderLesson(lesson) {
    const isAssignment = isAssignmentContent(lesson);
    const facts = isAssignment
        ? ["Assignment", lesson.dueDate ? `due ${formatCompactDate(lesson.dueDate)}` : "no due date", lesson.points && `${lesson.points} points`]
        : ["Video", lesson.duration !== "Video" && lesson.duration];
    return `
        <li><button type="button" class="lesson" id="lesson-${escapeHtml(lesson.id)}" data-action="edit-lesson" data-id="${escapeHtml(lesson.id)}">
            ${getIcon(isAssignment ? "tasks" : "play")}
            <span>${escapeHtml(lesson.title)}<span class="note">${escapeHtml(facts.filter(Boolean).join(" · "))}</span></span>
            <span class="note">Edit</span>
        </button></li>`;
}

function renderSection(section) {
    const id = escapeHtml(section.id);
    return `
        <section class="part" aria-labelledby="title-${id}">
            <div class="part-head">
                <h2 id="title-${id}">${escapeHtml(section.title)}</h2>
                <span class="note">${countLessons(section)}</span>
                <button type="button" class="btn btn-ghost" id="rename-${id}" data-action="rename-section" data-id="${id}" aria-label="Rename ${escapeHtml(section.title)}">Rename</button>
                <button type="button" class="btn btn-ghost" id="delete-${id}" data-action="delete-section" data-id="${id}" aria-label="Delete ${escapeHtml(section.title)}">Delete</button>
            </div>
            ${section.lessons.length ? `<ul class="rows">${section.lessons.map(renderLesson).join("")}</ul>` : `<p class="note">Nothing in here yet.</p>`}
            <button type="button" class="btn" id="add-${id}" data-action="add-lesson" data-id="${id}" aria-label="Add a lesson to ${escapeHtml(section.title)}">Add lesson</button>
        </section>`;
}

function render() {
    if (!courses) return;
    const course = getCourse();
    $("courseActions").hidden = !course;
    if (!course) {
        $("courseTitle").textContent = "No courses yet";
        $("courseText").textContent = "Go back to Resources and add the first one.";
        setHtml($("sectionList"), "");
        setHtml($("courseSide"), "");
        return;
    }
    courseId = course.id;
    window.history.replaceState(null, "", `?${new URLSearchParams({ courseId })}`);
    document.title = `${course.title} - DHIVE`;
    $("courseTitle").textContent = course.title;
    $("courseText").textContent = course.description;
    setHtml($("sectionList"), course.sections.map(renderSection).join("")
        || `<p class="empty"><strong>This course is still empty</strong>Add the first lesson. You can name its section in the same step.</p>`);
    setHtml($("courseSide"), `
        <section>
            <h2>What students see first</h2>
            <img class="course-picture" src="${escapeHtml(getCoursePicture(course))}" alt="" width="480" height="270" />
            <p class="note">${escapeHtml([course.playlistLabel, course.lessonCount].filter(Boolean).join(" · "))}</p>
            <p class="note">${escapeHtml(course.authorsLine)}</p>
        </section>
        <section>
            <h2>Notes for students</h2>
            ${course.sessionNotes.length ? `<ul>${course.sessionNotes.map((note) => `<li>${escapeHtml(note)}</li>`).join("")}</ul>` : `<p class="note">None yet. Add them under “Edit details”.</p>`}
        </section>`);
}

// ---------- saving ----------
async function saveCourse(change) {
    const next = courses.map((course) => course.id === courseId ? { ...course, ...change } : course);
    await saveContent(CONTENT_PATHS.videoCourses, next);
    courses = normalizeCourses(next);
    render();
}

function saveSections(sections) {
    return saveCourse({ sections: sections.map((section) => ({ ...section, meta: countLessons(section) })) });
}

// ---------- the lesson window ----------
function showLessonFields() {
    const shown = [lessonFields.type.value, lessonFields.section.value ? "" : "new-section"];
    lessonForm.querySelectorAll("[data-kind]").forEach((part) => { part.hidden = !shown.includes(part.dataset.kind); });
}

function showVideo() {
    const url = normalizeWebUrl(lessonFields.videoUrl.value);
    $("videoPreview").hidden = !url;
    setHtml($("videoPreview"), url ? `<iframe src="${escapeHtml(normalizeEmbedUrl(url))}" title="Preview of the video" allow="encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>` : "");
}

function openLesson(lesson, sectionId) {
    editedLesson = lesson;
    editedSectionId = sectionId;
    lessonForm.reset();
    lessonFields.section.innerHTML = getCourse().sections
        .map((section) => `<option value="${escapeHtml(section.id)}">${escapeHtml(section.title)}</option>`).join("") + `<option value="">New section…</option>`;
    lessonFields.section.value = sectionId;
    lessonFields.type.value = lesson?.type || "video";
    if (lesson) {
        ["title", "videoUrl", "duration", "dueDate", "points", "summary"].forEach((name) => { lessonFields[name].value = lesson[name]; });
        lessonFields.instructions.value = lesson.instructions.join("\n");
    }
    $("lessonDialogTitle").textContent = lesson ? "Edit lesson" : "Add a lesson";
    $("lessonDelete").hidden = !lesson;
    $("lessonMessage").textContent = "";
    showLessonFields();
    showVideo();
    $("lessonDialog").showModal();
    if (!lesson) lessonFields.title.focus();
}

function saveLesson(event) {
    event.preventDefault();
    const type = lessonFields.type.value;
    const isVideo = type === "video";
    const read = (name) => lessonFields[name].value.trim();
    const videoUrl = normalizeWebUrl(read("videoUrl"));
    const problem = !read("title") ? ["title", "Give the lesson a title."]
        : !lessonFields.section.value && !read("newSection") ? ["newSection", "Name the new section."]
            : isVideo && !videoUrl ? ["videoUrl", "Add the link to the video, for example from YouTube."] : null;
    if (problem) {
        showProblem(lessonForm, ...problem);
        return;
    }

    // Whatever this window does not show stays as it was.
    const lesson = {
        ...editedLesson,
        id: editedLesson?.id || `lesson-${createClientId()}`,
        type,
        title: read("title"),
        summary: read("summary"),
        duration: isVideo ? read("duration") || "Video" : "Assignment",
        videoUrl: isVideo ? normalizeEmbedUrl(videoUrl) : "",
        dueDate: isVideo ? "" : read("dueDate"),
        points: isVideo ? "" : read("points"),
        instructions: isVideo ? [] : getLines(read("instructions"))
    };
    const { sections } = getCourse();
    const target = lessonFields.section.value || `section-${createClientId()}`;
    const all = lessonFields.section.value ? sections : [...sections, { id: target, title: read("newSection"), lessons: [] }];
    const next = all.map((section) => {
        const isHere = section.lessons.some(({ id }) => id === lesson.id);
        if (section.id !== target) return isHere ? { ...section, lessons: section.lessons.filter(({ id }) => id !== lesson.id) } : section;
        return { ...section, lessons: isHere ? section.lessons.map((old) => old.id === lesson.id ? lesson : old) : [...section.lessons, lesson] };
    });
    saveWindow(lessonForm, () => saveSections(next), editedLesson ? "Lesson saved" : "Lesson added. Students can see it now.");
}

// ---------- page ----------
const actions = {
    "add-lesson": (id) => openLesson(null, id || getCourse().sections.at(-1)?.id || ""),
    "edit-lesson": (id) => {
        const section = getCourse().sections.find(({ lessons }) => lessons.some((lesson) => lesson.id === id));
        openLesson(section.lessons.find((lesson) => lesson.id === id), section.id);
    },
    "rename-section": (id) => {
        editedSectionId = id;
        $("sectionForm").elements.title.value = getCourse().sections.find((section) => section.id === id).title;
        $("sectionMessage").textContent = "";
        $("sectionDialog").showModal();
    },
    "delete-section": (id) => {
        const { sections } = getCourse();
        const section = sections.find((entry) => entry.id === id);
        const text = section.lessons.length ? `Its ${countLessons(section)} and what students did in them go too. This cannot be undone.` : undefined;
        deleteAfterAsking(`Delete “${section.title}”?`, () => saveSections(sections.filter((entry) => entry !== section)), text);
    },
    details: () => {
        const course = getCourse();
        DETAILS.forEach((name) => { detailsFields[name].value = course[name]; });
        detailsFields.imageUrl.value = getOwnPicture(course.imageUrl);
        detailsFields.courseUrl.value = isOwnCourse(course.courseUrl) ? "" : course.courseUrl;
        detailsFields.overviewParagraphs.value = course.overviewParagraphs.join("\n");
        detailsFields.sessionNotes.value = course.sessionNotes.join("\n");
        $("detailsMessage").textContent = "";
        $("detailsDialog").showModal();
    }
};

document.querySelector("main").addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (button) actions[button.dataset.action](button.dataset.id);
});
lessonForm.addEventListener("change", (event) => {
    if (event.target.name === "videoUrl") showVideo();
    else showLessonFields();
});
lessonForm.addEventListener("submit", saveLesson);
$("lessonDialog").addEventListener("close", () => setHtml($("videoPreview"), "")); // a closed window must not keep talking
$("lessonDelete").addEventListener("click", () => {
    const { sections } = getCourse();
    deleteAfterAsking(`Delete “${editedLesson.title}”?`, async () => {
        await saveSections(sections.map((section) => ({ ...section, lessons: section.lessons.filter(({ id }) => id !== editedLesson.id) })));
        $("lessonDialog").close();
    }, "What students did in it goes too. This cannot be undone.");
});
$("sectionForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const title = event.target.elements.title.value.trim();
    if (!title) {
        showProblem(event.target, "title", "Give the section a name.");
        return;
    }
    saveWindow(event.target, () => saveSections(getCourse().sections.map((section) => section.id === editedSectionId ? { ...section, title } : section)), "Section renamed");
});
$("detailsForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const change = Object.fromEntries(DETAILS.map((name) => [name, detailsFields[name].value.trim()]));
    const wrongLink = ["playerEmbedUrl", "imageUrl", "courseUrl"].find((name) => detailsFields[name].value.trim() && !normalizeWebUrl(detailsFields[name].value));
    if (!change.title || wrongLink) {
        showProblem(event.target, ...(change.title ? [wrongLink, "That link does not look right. Copy it from the address bar of your browser."] : ["title", "Give the course a title."]));
        return;
    }
    change.courseUrl = normalizeWebUrl(detailsFields.courseUrl.value) || "course-player.html";
    change.playerEmbedUrl = normalizeEmbedUrl(normalizeWebUrl(change.playerEmbedUrl));
    change.imageUrl = normalizeWebUrl(detailsFields.imageUrl.value);
    change.overviewParagraphs = getLines(detailsFields.overviewParagraphs.value);
    change.sessionNotes = getLines(detailsFields.sessionNotes.value);
    saveWindow(event.target, () => saveCourse(change), "Course details saved");
});

$("detailsDelete").addEventListener("click", () => {
    const { id, title } = getCourse();
    deleteAfterAsking(`Delete “${title}”?`, async () => {
        await saveContent(CONTENT_PATHS.videoCourses, courses.filter((course) => course.id !== id));
        window.location.href = "teacher-dashboard.html#resources";
    }, "All its lessons and what students did in them go too. This cannot be undone.");
});

onAuthStateChanged(auth, async (user) => {
    if (!(await guardTeacherPortal(user)) || courses) return;
    watchContent(CONTENT_PATHS.videoCourses, DEFAULT_VIDEO_COURSES, (saved) => {
        courses = normalizeCourses(saved, DEFAULT_VIDEO_COURSES);
        render();
    });
});
