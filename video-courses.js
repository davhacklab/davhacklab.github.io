import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import {
    CONTENT_PATHS,
    DEFAULT_VIDEO_COURSES,
    auth,
    escapeHtml,
    safeUrl,
    watchContent,
    watchStudentProfile
} from "./portal-data.js";
import { getCourseItems, getCoursePicture, getNextItem, isCourseContentCompleted, normalizeCourses } from "./course-content.js";
import { guardStudentPortal, setHtml } from "./account-access.js";

let courses = null;
let profile = null;

// The player opens the first lesson that is not done yet. A teacher can also link to a course somewhere else.
function getCourseLink(course) {
    const url = safeUrl(course.courseUrl, "course-player.html");
    return escapeHtml(/course-player\.html/i.test(url) ? `course-player.html?courseId=${encodeURIComponent(course.id)}` : url);
}

function addProgress(course) {
    const items = getCourseItems(course).map(({ item }) => item);
    const done = items.filter((item) => isCourseContentCompleted(profile, course.id, item.id)).length;
    const next = getNextItem(course, profile);
    const facts = [course.playlistLabel, course.lessonCount];
    return { course, done, next, part: done / items.length || 0, facts: (done ? [course.playlistLabel, next ? `${done} of ${items.length} done` : "Finished"] : facts).filter(Boolean).join(" · ") };
}

function renderPicture({ course, part }) {
    return `
        <img src="${escapeHtml(getCoursePicture(course))}" alt="" width="480" height="270" loading="lazy" />
        ${part ? `<span style="--done: ${Math.round(part * 100)}%"></span>` : ""}`;
}

function render() {
    if (!courses || !profile) return;
    const all = courses.map(addProgress);
    // Someone in the middle of a course goes on with it. Everybody else starts with the first one.
    const [first] = all.filter(({ next }) => next).sort((left, right) => right.part - left.part);
    const others = all.filter((entry) => entry !== first);

    setHtml(document.getElementById("courseList"), !all.length ? `
        <p class="empty"><strong>No courses yet</strong>They show up here as soon as a mentor adds one.</p>` : `
        ${first ? `
        <section class="first-course">
            <a class="course-picture" href="${getCourseLink(first.course)}" tabindex="-1" aria-hidden="true">${renderPicture(first)}</a>
            <div>
                <h2>${escapeHtml(first.course.title)}</h2>
                <p>${escapeHtml(first.course.description)}</p>
                <p class="note">${escapeHtml(first.done ? `${first.facts}. Next: ${first.next.title}` : first.facts)}</p>
                <a class="btn btn-primary btn-large" id="firstCourse" href="${getCourseLink(first.course)}">${escapeHtml(first.done ? "Continue course" : first.course.ctaLabel)}</a>
            </div>
        </section>` : ""}
        ${others.length ? `
        <h2 class="courses-title">${first ? "More courses" : "You finished every course"}</h2>
        <ul class="courses">${others.map((entry) => `
            <li><a id="course-${escapeHtml(entry.course.id)}" href="${getCourseLink(entry.course)}">
                <span class="course-picture">${renderPicture(entry)}</span>
                <h3>${escapeHtml(entry.course.title)}</h3>
                <p class="note">${escapeHtml(entry.facts)}</p>
            </a></li>`).join("")}
        </ul>` : ""}`);
}

onAuthStateChanged(auth, async (user) => {
    if (!(await guardStudentPortal(user)) || courses) return;
    watchStudentProfile(user.uid, (saved) => {
        profile = saved;
        render();
    });
    watchContent(CONTENT_PATHS.videoCourses, DEFAULT_VIDEO_COURSES, (saved) => {
        courses = normalizeCourses(saved, DEFAULT_VIDEO_COURSES);
        render();
    });
});
