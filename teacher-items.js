// What a teacher has to know about the club, counted from what is saved.
// No page code in here, so scripts/check-teacher.mjs can test it.
import { getDepth, setCourseContentCompletion, syncProfileCourseStats } from "./course-content.js";
import { formatTime, getDayKey, getRequests, nameDay, parseTimes, toText } from "./home-items.js";
import { getDisplayName, normalizeWebUrl } from "./portal-data.js";

function nameTime(time, now) {
    const date = new Date(time || NaN);
    return Number.isNaN(date.getTime()) ? "" : nameDay(getDayKey(date), now);
}

// ---------- students ----------
// From the surface down.
export function getPeople({ students, courses, projects }) {
    return students.map(({ userId, profile }) => ({
        userId,
        profile,
        name: getDisplayName(profile, "Student"),
        depth: getDepth(profile, courses, projects.filter(({ ownerId }) => ownerId === userId).length)
    })).sort((left, right) => left.depth.metres - right.depth.metres || left.name.localeCompare(right.name));
}

// Everything handed in: what waits first with the oldest on top, then what is checked with the newest on top.
export function getWork(people) {
    const work = people.flatMap(({ userId, name, profile }) => profile.assignments
        .filter((item) => item.source === "course-assignment" && (item.submissionUrl || item.reviewStatus === "verified" || item.status === "completed"))
        .map((assignment) => ({
            id: `work:${userId}:${assignment.id || assignment.title}`,
            userId,
            name,
            assignment,
            isWaiting: assignment.reviewStatus !== "verified" && assignment.status !== "completed"
        })));
    const getTime = ({ assignment, isWaiting }) => String((!isWaiting && assignment.reviewedAt) || assignment.submittedAt || "");
    return work.sort((left, right) => right.isWaiting - left.isWaiting
        || (left.isWaiting ? getTime(left).localeCompare(getTime(right)) : getTime(right).localeCompare(getTime(left))));
}

export function markAsChecked(profile, assignment, { awardedPoints, teacherFeedback }, courses) {
    const key = assignment.id || assignment.title;
    const checked = {
        ...profile,
        assignments: profile.assignments.map((item) => (item.id || item.title) !== key ? item : {
            ...item, status: "completed", reviewStatus: "verified", verifiedByTeacher: true, awardedPoints, teacherFeedback, reviewedAt: new Date().toISOString()
        })
    };
    return syncProfileCourseStats(assignment.courseId
        ? setCourseContentCompletion(checked, assignment.courseId, { id: assignment.id, type: "assignment" }, true)
        : checked, courses);
}

// `numbers` holds only the ones the teacher changed. They stay as typed, all others keep counting on their own.
export function changeStudent(profile, { teacherTags, numbers }, courses) {
    return syncProfileCourseStats({
        ...profile,
        teacherTags,
        stats: { ...profile.stats, ...numbers },
        teacherManagedStats: { ...profile.teacherManagedStats, ...numbers }
    }, courses);
}

// ---------- what waits for the teacher ----------
function toWorkItem({ id, userId, name, assignment, isWaiting }, now) {
    const day = nameTime(assignment.submittedAt, now);
    const points = parseInt(assignment.points, 10);
    return {
        id,
        kind: "work",
        userId,
        name,
        title: assignment.title || "Course assignment",
        status: `from ${name}`,
        detail: toText(["Handed in", day, assignment.courseTitle && `for ${assignment.courseTitle}`].filter(Boolean).join(" "), points && `Worth ${points} points`, !isWaiting && `Checked ${nameTime(assignment.reviewedAt, now)}`.trim()),
        note: isWaiting ? [name, day].filter(Boolean).join(", ") : [name, assignment.awardedPoints ? `${assignment.awardedPoints} points` : "checked"].join(", "),
        actions: [{ label: "Check work", action: "check" }]
    };
}

function toQuestionItem({ id, title, description, authorName, authorAvatar, createdAt }, now) {
    const day = nameTime(createdAt, now);
    return {
        id: `question:${id}`,
        kind: "question",
        questionId: id,
        face: authorAvatar || "images/avatar.png",
        title: title || "A question",
        status: `asks ${authorName || "a member"}`,
        detail: toText(description, "Nobody has answered yet"),
        note: `${authorName || "A member"} asked ${day}`.trim(),
        actions: [{ label: "Answer", action: "answer" }]
    };
}

// data: { work, requests, questions, uid }. A student who handed something in comes before everything else.
export function getWaiting({ work, requests, questions, uid }, now = new Date()) {
    return [
        ...work.filter(({ isWaiting }) => isWaiting).map((entry) => toWorkItem(entry, now)),
        ...getRequests({ requests }),
        ...questions.filter((question) => question.authorId !== uid && !Object.keys(question.answers || {}).length)
            .sort((left, right) => String(left.createdAt).localeCompare(String(right.createdAt)))
            .map((question) => toQuestionItem(question, now))
    ];
}

export function getChecked(work, now = new Date()) {
    return work.filter(({ isWaiting }) => !isWaiting).map((entry) => toWorkItem(entry, now));
}

// ---------- what teachers type ----------
// A page of this site or a web address, "github.com/me" included. Empty if it is neither.
export function toLink(text) {
    return /^[\w-]+\.html([?#].*)?$/i.test(text) ? text : normalizeWebUrl(text);
}

// The day of a session is saved as words. A time field speaks "15:30".
export function toTimeFields(timeRange) {
    const toField = (minutes) => minutes === null ? "" : `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    const { start, end } = parseTimes(timeRange);
    return { start: toField(start), end: toField(end) };
}

export function toTimeRange(start, end) {
    const toWords = (field) => formatTime(Number(field.slice(0, 2)) * 60 + Number(field.slice(3, 5)));
    return [start, end].filter(Boolean).map(toWords).join(" to ");
}
