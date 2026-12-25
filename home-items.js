// Everything a student can do or join, in one shape and with the most urgent first.
// No page code in here, so scripts/check-home.mjs can test it.
import {
    getCourseAssignmentEntries,
    getCourseCompletionPercent,
    getCourseItems,
    getCoursePicture,
    getCourseProgressState,
    isOwnCourse,
    isCourseContentCompleted
} from "./course-content.js";
import { safeUrl } from "./portal-data.js";

const HOUR = 3600000;
export const PROFILE_FIELDS = ["displayName", "classSection", "email", "headline", "school", "track", "location", "phone", "portfolioUrl", "bio"];

// ---------- days ----------
export function getDayKey(date) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
        .map((part) => String(part).padStart(2, "0"))
        .join("-");
}

export function toDate(day) {
    return new Date(`${day}T00:00:00`);
}

export function addDays(date, days) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function formatDay(day, options) {
    return new Intl.DateTimeFormat("en-IN", options).format(toDate(day));
}

function countDays(day, now) {
    return Math.round((toDate(day) - toDate(getDayKey(now))) / (24 * HOUR));
}

// "today", "on Friday" or "on 14 January": the shortest name that cannot be misread
export function nameDay(day, now) {
    const away = countDays(day, now);
    const near = { "-1": "yesterday", 0: "today", 1: "tomorrow" }[away];
    return near || `on ${formatDay(day, Math.abs(away) < 7 ? { weekday: "long" } : { day: "numeric", month: "long" })}`;
}

const TIME = String.raw`(\d{1,2})(?:[:.](\d\d))?\s*([ap]\.?m\b)?`;
const TIME_RANGE = new RegExp(String.raw`\b${TIME}(?:\.?\s*(?:-|–|—|to|till|until)\s*${TIME})?`, "gi");

function toMinutes(hour, minute, half) {
    return (half ? (hour % 12) + (/p/i.test(half) ? 12 : 0) : Number(hour)) * 60 + Number(minute || 0);
}

// Teachers type the time by hand: "3:30 PM to 4:30 PM", "3 - 4 pm", "15:30". Returns minutes since midnight.
export function parseTimes(text = "") {
    for (const [, hour, minute, half, endHour, endMinute, endHalf] of String(text).matchAll(TIME_RANGE)) {
        const is24 = !half && !endHalf && (hour > 12 || endHour > 12 || hour[0] === "0");
        // "3:30" alone can be night or day, and "Room 12" is no time at all.
        if (hour > 23 || (!is24 && !half && !endHalf)) continue;
        let start = toMinutes(hour, minute, half || endHalf);
        const end = endHour ? toMinutes(endHour, endMinute, endHalf || half) : null;
        // "11 - 1 pm" starts in the morning
        if (!half && end !== null && start > end) start -= 720;
        return { start, end: end > start ? end : null };
    }
    return { start: null, end: null };
}

export function formatTime(minutes) {
    return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })
        .format(new Date(2026, 0, 1, 0, minutes)).toUpperCase();
}

// Teachers end their notes with or without a full stop.
export function toText(...parts) {
    return parts.filter(Boolean).map((part) => String(part).trim().replace(/([^.!?…])$/, "$1.")).join(" ");
}

// ---------- items ----------
export function getSessions({ events }, now) {
    return (events || []).filter((event) => /^\d{4}-\d\d-\d\d$/.test(event.date)).map((event) => {
        const { start, end } = parseTimes(event.timeRange);
        const away = countDays(event.date, now);
        const begins = start === null ? null : toDate(event.date).getTime() + start * 60000;
        const ends = begins === null ? addDays(toDate(event.date), 1).getTime() : begins + (end === null ? HOUR : (end - start) * 60000);
        const isOver = ends <= now.getTime();
        const isLive = begins !== null && begins <= now.getTime() && !isOver;
        const wait = begins === null ? Infinity : begins - now.getTime();
        const at = start === null ? "" : ` at ${formatTime(start)}`;
        const isSoon = !isOver && wait > 0 && wait <= HOUR;
        const joinLink = safeUrl(event.joinLink, "");
        const page = { label: "See details", url: `events.html?view=${away >= 0 ? "upcoming" : "past"}&eventId=${encodeURIComponent(event.id || "")}` };
        return {
            id: `session:${event.id}`,
            kind: "session",
            title: event.title || "Club session",
            status: isOver ? `was ${nameDay(event.date, now)}`
                : isLive ? "happening now"
                    : isSoon ? `starts in ${Math.ceil(wait / 60000)} minute${Math.ceil(wait / 60000) === 1 ? "" : "s"}`
                        : `${nameDay(event.date, now).replace(/^on (?!\d)/, "")}${at}`,
            detail: toText([event.mentor && `With ${event.mentor}`, end !== null && `until ${formatTime(end)}`].filter(Boolean).join(", ").replace(/^u/, "U"), event.summary),
            note: isLive ? "Now" : start === null ? (/\d/.test(event.timeRange) ? event.timeRange : "Session") : formatTime(start),
            day: event.date,
            minutes: start ?? 1440,
            isDone: isOver,
            isNow: isLive || isSoon,
            // An open session comes before everything, today's later sessions come after work that is late.
            pageUrl: page.url,
            rank: isLive || isSoon ? 0 : away === 0 ? 2 : away < 7 ? 4 : 7,
            actions: !isOver && away === 0 && joinLink ? [{ label: "Join session", url: joinLink, isExternal: true }, page] : [page]
        };
    });
}

export function getAssignments({ courses, profile, user }, now) {
    const joined = user?.metadata?.creationTime;
    const joinDay = joined ? getDayKey(new Date(joined)) : "";
    const saved = new Map(profile.assignments.map((item) => [item.id, item]));
    return getCourseAssignmentEntries(courses || [], profile).map((entry) => {
        const own = saved.get(entry.id) || {};
        const isDone = entry.status === "completed";
        const isWaiting = !isDone && own.status === "submitted";
        // Nobody is late for work that was due before they joined.
        const day = /^\d{4}-\d\d-\d\d$/.test(entry.dueDate) && entry.dueDate >= joinDay ? entry.dueDate : "";
        const isLate = Boolean(day) && !isDone && !isWaiting && day < getDayKey(now);
        const points = own.verifiedByTeacher ? own.awardedPoints : entry.points;
        const isOpen = !isDone && !isWaiting;
        return {
            id: `assignment:${entry.id}`,
            kind: "assignment",
            title: entry.title,
            status: isDone ? (points ? `done, ${points} points` : "done")
                : isWaiting ? "waiting for your teacher"
                    : isLate ? `was due ${nameDay(day, now)}`
                        : day ? `due ${nameDay(day, now)}` : "no due date",
            detail: own.teacherFeedback ? `Your teacher says: ${own.teacherFeedback}`
                : toText(entry.summary, isOpen && points && `Worth ${points} points`),
            note: isDone ? "Done" : isWaiting ? "In review" : isLate ? `Was due ${nameDay(day, now).replace("on ", "")}` : day ? "Due" : "No due date",
            // Late work is today's work, so it moves to today instead of hiding in an old week.
            day: isLate ? getDayKey(now) : day,
            minutes: 1439,
            isLate,
            isDone,
            isWaiting,
            icon: "file",
            pageUrl: entry.actionUrl,
            rank: isLate ? 1 : !day ? 6 : countDays(day, now) < 7 ? 3 : 7,
            actions: [{ label: isOpen ? entry.ctaLabel : "View assignment", url: entry.actionUrl }]
        };
    });
}

function getTasks({ tasks, profile }) {
    const saved = new Map(profile.assignments.map((item) => [item.id || item.title, item]));
    return tasks.map((task) => {
        const isDone = saved.get(task.id)?.status === "completed";
        const url = safeUrl(task.actionUrl, "");
        const tick = { label: isDone ? "Mark as not done" : "Mark as done", action: isDone ? "undo" : "done" };
        return {
            id: `task:${task.id}`,
            kind: "task",
            title: task.title || "Untitled task",
            status: isDone ? "done" : "any time you like",
            detail: task.description,
            note: task.description,
            taskId: task.id,
            isDone,
            rank: 6,
            actions: [url && { label: task.actionLabel || "Open", url }, tick].filter(Boolean)
        };
    });
}

function getLessons({ courses, profile }) {
    const open = (courses || []).filter((course) => isOwnCourse(course.courseUrl)).map((course) => ({
        course,
        next: getCourseItems(course).find(({ item }) => item.type !== "assignment" && !isCourseContentCompleted(profile, course.id, item.id)),
        isStarted: getCourseProgressState(profile, course.id).startedContentIds.length > 0,
        percent: getCourseCompletionPercent(course, profile)
    })).filter(({ next }) => next);
    const started = open.filter((entry) => entry.isStarted).sort((left, right) => right.percent - left.percent);
    // Someone in the middle of a course needs no second one. Everybody else gets one to begin with.
    return (started.length ? started : open.slice(0, 1)).map(({ course, next, isStarted, percent }) => ({
        id: `lesson:${course.id}`,
        kind: "lesson",
        title: next.item.title,
        status: isStarted ? `next in ${course.title}` : `first in ${course.title}`,
        detail: next.item.summary || (isStarted ? `You have finished ${percent}% of this course.` : course.description),
        note: isStarted ? `Next in ${course.title}` : `First in ${course.title}`,
        picture: getCoursePicture(course),
        rank: 5,
        actions: [
            { label: isStarted ? "Continue course" : "Start course", url: `course-player.html?courseId=${encodeURIComponent(course.id)}&sectionId=${encodeURIComponent(next.section.id)}&contentId=${encodeURIComponent(next.item.id)}` },
            { label: "All courses", url: "video-courses.html" }
        ]
    }));
}

export function getRequests({ requests }) {
    return (requests || []).map((request) => {
        const name = request.fromUserName || "A DHIVE member";
        const about = request.projectTitle ? `on ${request.projectTitle}` : request.lane ? `on something in ${request.lane}` : "on a project";
        return {
            id: `request:${request.fromUserId}`,
            kind: "request",
            title: `${name} wants to team up`,
            status: about,
            detail: "Accept to share your email addresses, so you two can plan it.",
            note: about.replace("on", "On"),
            face: request.fromUserAvatar || "images/avatar.png",
            fromUserId: request.fromUserId,
            rank: 5,
            actions: [{ label: "Accept", action: "accepted" }, { label: "Decline", action: "declined" }]
        };
    });
}

// Three small things that make a new member part of the club, one at a time.
function getFirstStep({ profile, posts, uid }) {
    const missing = PROFILE_FIELDS.filter((field) => !String(profile[field] || "").trim()).length;
    const shared = Math.max(0, 3 - posts.filter((post) => post.authorId === uid).length);
    const liked = Math.max(0, 5 - posts.filter((post) => post.likes?.[uid]).length);
    const [step] = [
        missing && { id: "step:profile", icon: "user", title: "Complete your profile", left: `${missing} detail${missing === 1 ? "" : "s"} to go`, detail: "Teachers and project partners see it. It takes about two minutes.", actions: [{ label: "Edit profile", action: "edit-profile" }] },
        shared && { id: "step:posts", icon: "users", title: "Say hello in the community", left: `${shared} post${shared === 1 ? "" : "s"} to go`, detail: "Show what you are building or ask what others are up to. Three posts and people know you.", actions: [{ label: "Open community", url: "community.html" }] },
        liked && { id: "step:likes", icon: "heart", title: "Cheer for someone’s work", left: `${liked} like${liked === 1 ? "" : "s"} to go`, detail: "A like on a first project means a lot to the person who made it.", actions: [{ label: "Open community", url: "community.html" }] }
    ].filter(Boolean);
    return step ? [{ ...step, kind: "step", status: step.left, note: step.left[0].toUpperCase() + step.left.slice(1), rank: 6.5 }] : [];
}

export function isOpen(item) {
    return !item.isDone && !item.isWaiting;
}

// data: { events, courses, profile, tasks, posts, requests, uid }
export function getHomeItems(data, now = new Date()) {
    return [getSessions, getAssignments, getRequests, getLessons, getTasks, getFirstStep]
        .flatMap((getPart) => getPart(data, now))
        .map((item, index) => ({ day: "", minutes: 0, index, ...item }))
        .sort((left, right) => left.rank - right.rank || left.day.localeCompare(right.day) || left.minutes - right.minutes || left.index - right.index);
}
