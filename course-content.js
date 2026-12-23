import { CLUB_PICTURE, getOwnPicture, safeUrl } from "./portal-data.js";

const DEFAULT_COURSE_EMBED_URL = "https://www.youtube.com/embed/ER9SspLe4Hg?si=psSOzWKeyWVhl3t9";

function normalizeTextLines(value, fallbackValue = []) {
    if (Array.isArray(value)) {
        return value
            .map((item) => String(item || "").trim())
            .filter(Boolean);
    }

    if (typeof value === "string") {
        return value
            .split(/\r?\n/)
            .map((item) => item.trim())
            .filter(Boolean);
    }

    return Array.isArray(fallbackValue) ? [...fallbackValue] : [];
}

export function normalizeEmbedUrl(url) {
    const input = safeUrl(url, "");
    if (!input) return DEFAULT_COURSE_EMBED_URL;

    if (/youtube\.com\/embed\//i.test(input) || /player\.vimeo\.com/i.test(input)) {
        return input;
    }

    const shortMatch = input.match(/(?:youtu\.be|youtube\.com\/(?:shorts|live))\/([\w-]+)/i);
    if (shortMatch) {
        return `https://www.youtube.com/embed/${shortMatch[1]}`;
    }

    const watchMatch = input.match(/[?&]v=([a-zA-Z0-9_-]+)/i);
    if (watchMatch) {
        return `https://www.youtube.com/embed/${watchMatch[1]}`;
    }

    return input;
}

export function isAssignmentContent(item = {}) {
    return String(item.type || "").trim().toLowerCase() === "assignment";
}

function isVideoContent(item = {}) {
    return !isAssignmentContent(item);
}

function normalizeCourseContentItem(item = {}, sectionIndex = 0, itemIndex = 0, fallbackPlayerUrl = DEFAULT_COURSE_EMBED_URL) {
    const type = isAssignmentContent(item) ? "assignment" : "video";
    const title = item.title || `${type === "assignment" ? "Assignment" : "Lesson"} ${itemIndex + 1}`;
    const duration = type === "assignment"
        ? (item.duration || item.assignmentLabel || "Assignment")
        : (item.duration || "Video");

    return {
        id: item.id || `${type}-${sectionIndex + 1}-${itemIndex + 1}`,
        type,
        title,
        duration,
        videoUrl: type === "assignment"
            ? ""
            : normalizeEmbedUrl(item.videoUrl || fallbackPlayerUrl),
        summary: item.summary || item.assignmentSummary || "",
        instructions: normalizeTextLines(item.instructions || item.assignmentInstructions),
        tag: item.tag || item.assignmentTag || "",
        dueDate: item.dueDate || item.assignmentDueDate || "",
        points: item.points || item.assignmentPoints || "",
        ctaLabel: item.ctaLabel || (type === "assignment" ? "Submit assignment" : "Play lesson"),
        aiSummary: String(item.aiSummary || "").trim(),
        aiKeyPoints: normalizeTextLines(item.aiKeyPoints)
    };
}

function normalizeCourseSections(course = {}) {
    const fallbackPlayerUrl = normalizeEmbedUrl(course.playerEmbedUrl || DEFAULT_COURSE_EMBED_URL);

    if (!Array.isArray(course.sections) || !course.sections.length) {
        return [
            {
                id: "section-1",
                title: "Section 1: Course Overview",
                meta: course.lessonCount || "New course",
                lessons: [
                    normalizeCourseContentItem({
                        id: "lesson-1-1",
                        title: course.title || "Course introduction",
                        videoUrl: fallbackPlayerUrl
                    }, 0, 0, fallbackPlayerUrl)
                ]
            }
        ];
    }

    return course.sections
        .filter(Boolean)
        .map((section, sectionIndex) => {
            const rawItems = Array.isArray(section.lessons) && section.lessons.length
                ? section.lessons
                : Array.isArray(section.items) && section.items.length
                    ? section.items
                    : [];
            const lessons = rawItems.map((item, itemIndex) => normalizeCourseContentItem(item, sectionIndex, itemIndex, fallbackPlayerUrl));
            const lessonCount = lessons.length;

            return {
                id: section.id || `section-${sectionIndex + 1}`,
                title: section.title || `Section ${sectionIndex + 1}`,
                meta: section.meta || `${lessonCount || 1} item${lessonCount === 1 ? "" : "s"}`,
                lessons
            };
        });
}

export function isOwnCourse(courseUrl = "course-player.html") {
    return /course-player\.html/i.test(courseUrl);
}

function normalizeCourse(course = {}, index = 0) {
    const description = course.description || "A teacher-curated video course will appear here.";
    const courseUrl = course.courseUrl || "course-player.html";
    // A course on another site needs no video here, and must not show the picture of ours.
    const playerEmbedUrl = course.playerEmbedUrl || isOwnCourse(courseUrl) ? normalizeEmbedUrl(course.playerEmbedUrl) : "";
    const sections = normalizeCourseSections({ ...course, playerEmbedUrl });
    const lessons = sections.reduce((sum, section) => sum + section.lessons.length, 0);

    return {
        id: course.id || `video-course-${index + 1}`,
        title: course.title || "Untitled course",
        playlistLabel: course.playlistLabel || "DHIVE Playlist",
        // Our own courses are counted, so the number stays right. A course on another site keeps what its teacher wrote.
        lessonCount: isOwnCourse(courseUrl) ? `${lessons} lesson${lessons === 1 ? "" : "s"}` : course.lessonCount || "",
        accessLabel: course.accessLabel || "FREE",
        description,
        imageUrl: course.imageUrl || "",
        mentorAvatars: Array.isArray(course.mentorAvatars) ? course.mentorAvatars : [],
        ctaLabel: course.ctaLabel || "Enroll for free",
        courseUrl,
        playerEmbedUrl,
        authorsLine: course.authorsLine || "By DHIVE Mentors",
        overviewParagraphs: normalizeTextLines(course.overviewParagraphs, [description]),
        sessionNotes: normalizeTextLines(course.sessionNotes),
        sections
    };
}

export function normalizeCourses(value, fallbackValue = []) {
    return (Array.isArray(value) ? value : fallbackValue)
        .filter(Boolean)
        .map((course, index) => normalizeCourse(course, index));
}

export function getCourseItems(course = {}) {
    const sections = Array.isArray(course.sections) ? course.sections : [];
    return sections.flatMap((section) => {
        const items = Array.isArray(section.lessons) ? section.lessons : [];
        return items.map((item) => ({
            section,
            item
        }));
    });
}

export function getCourseProgressState(profile = {}, courseId = "") {
    if (!courseId) {
        return {
            completedContentIds: [],
            startedContentIds: [],
            submittedAssignmentIds: [],
            updatedAt: ""
        };
    }

    const courseProgress = profile?.courseProgress && typeof profile.courseProgress === "object"
        ? profile.courseProgress
        : {};
    const progress = courseProgress[courseId] && typeof courseProgress[courseId] === "object"
        ? courseProgress[courseId]
        : {};

    return {
        completedContentIds: Array.isArray(progress.completedContentIds) ? [...progress.completedContentIds] : [],
        startedContentIds: Array.isArray(progress.startedContentIds) ? [...progress.startedContentIds] : [],
        submittedAssignmentIds: Array.isArray(progress.submittedAssignmentIds) ? [...progress.submittedAssignmentIds] : [],
        updatedAt: progress.updatedAt || ""
    };
}

export function isCourseContentCompleted(profile = {}, courseId = "", contentId = "") {
    if (!courseId || !contentId) return false;
    const progress = getCourseProgressState(profile, courseId);
    return progress.completedContentIds.includes(contentId);
}

// Where a student goes on: the first lesson that is neither done nor waiting for the teacher.
export function getNextItem(course, profile) {
    const open = getCourseItems(course).map(({ item }) => item).filter((item) => !isCourseContentCompleted(profile, course.id, item.id));
    const sent = new Set(profile.assignments.filter(({ status }) => status === "submitted").map(({ id }) => id));
    return open.find(({ id }) => !sent.has(id)) || open[0];
}

export function setCourseContentCompletion(profile = {}, courseId = "", item = {}, isComplete = true) {
    if (!courseId || !item?.id) {
        return JSON.parse(JSON.stringify(profile || {}));
    }

    const nextProfile = JSON.parse(JSON.stringify(profile || {}));
    nextProfile.courseProgress ||= {};

    const currentState = getCourseProgressState(nextProfile, courseId);
    const completedContentIds = new Set(currentState.completedContentIds);
    const startedContentIds = new Set(currentState.startedContentIds);
    const submittedAssignmentIds = new Set(currentState.submittedAssignmentIds);

    startedContentIds.add(item.id);

    if (isComplete) {
        completedContentIds.add(item.id);
        if (isAssignmentContent(item)) {
            submittedAssignmentIds.add(item.id);
        }
    } else {
        completedContentIds.delete(item.id);
        if (isAssignmentContent(item)) {
            submittedAssignmentIds.delete(item.id);
        }
    }

    nextProfile.courseProgress[courseId] = {
        completedContentIds: [...completedContentIds],
        startedContentIds: [...startedContentIds],
        submittedAssignmentIds: [...submittedAssignmentIds],
        updatedAt: new Date().toISOString()
    };

    return nextProfile;
}

export function getCourseCompletionPercent(course = {}, profile = {}) {
    const items = getCourseItems(course).map(({ item }) => item);
    if (!items.length) return 0;

    const completedCount = items.filter((item) => isCourseContentCompleted(profile, course.id, item.id)).length;

    return Math.round((completedCount / items.length) * 100);
}

function getCompletedCourseCount(courses = [], profile = {}) {
    return courses.filter((course) => getCourseCompletionPercent(course, profile) >= 100).length;
}

function getCompletedCourseAssignmentCount(courses = [], profile = {}) {
    return courses.reduce((count, course) => {
        return count + getCourseItems(course)
            .map(({ item }) => item)
            .filter((item) => isAssignmentContent(item) && isCourseContentCompleted(profile, course.id, item.id))
            .length;
    }, 0);
}

function buildCourseProgressEntries(courses = [], profile = {}) {
    return courses.map((course) => ({
        id: `progress-${course.id}`,
        courseId: course.id,
        title: course.title || "Untitled course",
        percent: getCourseCompletionPercent(course, profile)
    }));
}

export function getCourseAssignmentEntries(courses = [], profile = {}) {
    return courses.flatMap((course) => getCourseItems(course)
        .filter(({ item }) => isAssignmentContent(item))
        .map(({ section, item }) => ({
            id: item.id,
            type: "course-assignment",
            courseId: course.id,
            sectionId: section.id,
            title: item.title,
            summary: item.summary || "Open the assignment to review the task brief and instructions.",
            status: isCourseContentCompleted(profile, course.id, item.id)
                ? "completed"
                : "up-next",
            actionUrl: `course-player.html?courseId=${encodeURIComponent(course.id)}&sectionId=${encodeURIComponent(section.id)}&contentId=${encodeURIComponent(item.id)}`,
            tag: item.tag || "",
            dueDate: item.dueDate || "",
            points: item.points || "",
            ctaLabel: item.ctaLabel || "Open assignment"
        })));
}

function getCourseAssignmentIdSet(courses = []) {
    return new Set(
        courses.flatMap((course) => getCourseItems(course)
            .map(({ item }) => item)
            .filter((item) => isAssignmentContent(item))
            .map((item) => item.id))
    );
}

function normalizeOptionalStatOverride(value) {
    const numeric = Number.parseInt(value, 10);
    return Number.isFinite(numeric) ? Math.max(0, numeric) : null;
}

function getTeacherManagedStat(profile = {}, key = "") {
    const teacherManagedStats = profile?.teacherManagedStats && typeof profile.teacherManagedStats === "object"
        ? profile.teacherManagedStats
        : {};
    return normalizeOptionalStatOverride(teacherManagedStats[key]);
}

export function syncProfileCourseStats(profile = {}, courses = []) {
    const nextProfile = JSON.parse(JSON.stringify(profile || {}));
    nextProfile.stats ||= {};
    const completedCoursesOverride = getTeacherManagedStat(nextProfile, "completedCourses");
    const completedAssignmentsOverride = getTeacherManagedStat(nextProfile, "completedAssignments");

    if (Array.isArray(courses) && courses.length) {
        nextProfile.progress = buildCourseProgressEntries(courses, nextProfile);
        nextProfile.stats.completedCourses = completedCoursesOverride ?? getCompletedCourseCount(courses, nextProfile);

        const courseAssignmentIds = getCourseAssignmentIdSet(courses);
        const standaloneCompletedAssignments = Array.isArray(nextProfile.assignments)
            ? nextProfile.assignments.filter((assignment) => assignment?.status === "completed" && !courseAssignmentIds.has(assignment.id)).length
            : 0;

        nextProfile.stats.completedAssignments = completedAssignmentsOverride
            ?? (getCompletedCourseAssignmentCount(courses, nextProfile) + standaloneCompletedAssignments);
        return nextProfile;
    }

    nextProfile.progress = Array.isArray(nextProfile.progress) ? nextProfile.progress : [];
    nextProfile.stats.completedCourses = completedCoursesOverride ?? (Number(nextProfile.stats.completedCourses) || 0);
    nextProfile.stats.completedAssignments = completedAssignmentsOverride ?? (Number(nextProfile.stats.completedAssignments) || 0);
    return nextProfile;
}

// A student's level as ocean depth. The zones are the real ones, so 250 m is the twilight zone: an intermediate learner.
export const DEPTH_ZONES = [
    { from: 0, name: "Sunlight zone", level: "Beginner" },
    { from: 200, name: "Twilight zone", level: "Intermediate" },
    { from: 1000, name: "Midnight zone", level: "Advanced" },
    { from: 4000, name: "The abyss", level: "Expert" }
];

export function formatMetres(metres) {
    return `${new Intl.NumberFormat("en-IN").format(metres)} m`;
}

// Counted from what is already saved every time, so there is no second number that can go wrong.
// A part with a `stat` is one a teacher can set by hand.
export function getDepth(profile, courses = [], ownProjects = 0) {
    const { stats } = syncProfileCourseStats(profile, courses);
    const lessons = courses.reduce((sum, course) => sum + getCourseItems(course)
        .filter(({ item }) => isVideoContent(item) && isCourseContentCompleted(profile, course.id, item.id)).length, 0);
    const parts = [
        { label: "Lessons finished", count: lessons, each: 10, kinds: ["lesson"] },
        { label: "Tasks and assignments done", stat: "completedAssignments", count: stats.completedAssignments, each: 25, kinds: ["assignment", "task"] },
        { label: "Courses finished", stat: "completedCourses", count: stats.completedCourses, each: 50, kinds: [] },
        { label: "Projects shared", stat: "submittedProjects", count: getTeacherManagedStat(profile, "submittedProjects") ?? ownProjects, each: 50, kinds: [] },
        { label: "Sessions joined", stat: "attendedEvents", count: Number(stats.attendedEvents) || 0, each: 15, kinds: ["session"] }
    ];
    const metres = parts.reduce((sum, part) => sum + part.count * part.each, 0);
    const at = DEPTH_ZONES.findLastIndex((zone) => metres >= zone.from);
    const next = DEPTH_ZONES[at + 1];
    return { metres, parts, zone: DEPTH_ZONES[at], next, toNext: next ? next.from - metres : 0 };
}

// A teacher's own picture first, then the one of the video. That one is 4:3 with black bars, so show it as 16:9.
export function getCoursePicture(course = {}) {
    const own = getOwnPicture(course.imageUrl);
    if (own) return own;
    const video = String(course.playerEmbedUrl || "").match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]+)/)?.[1];
    return video ? `https://i.ytimg.com/vi/${video}/hqdefault.jpg` : CLUB_PICTURE;
}
