// Run: node scripts/check-home.mjs
// The dashboard headline must be the most urgent thing, and the depth must match the ocean zones.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// The browser loads Firebase from a web address. Node only needs the names to exist.
globalThis.document = globalThis.window = new EventTarget();
registerHooks({
    resolve: (url, context, next) => (url.startsWith("https://www.gstatic.com/")
        ? { url: `data:text/javascript,${encodeURIComponent("const f=()=>({});export{" + ["initializeApp", "getApp", "getAuth"].map((name) => `f as ${name}`).join(",") + "};export const getApps=()=>[];")}`, shortCircuit: true }
        : next(url, context))
});
const { getHomeItems, isOpen, parseTimes } = await import("../home-items.js");
const { getDepth } = await import("../course-content.js");

// ---------- times as teachers type them ----------
const times = {
    "3:30 PM to 4:30 PM": [930, 990],
    "3 - 4 pm": [900, 960],
    "11 - 1 pm": [660, 780],
    "10:00 AM - 11.30 AM": [600, 690],
    "15:30": [930, null],
    "12:15 pm": [735, null],
    "9 a.m. to 10 a.m.": [540, 600],
    "9:00 - 17:00": [540, 1020],
    "Room 12, 3:30 PM": [930, null],
    "3:30 PM, Room 2": [930, null],
    "3:30": [null, null],
    TBA: [null, null],
    "": [null, null]
};
Object.entries(times).forEach(([text, [start, end]]) => assert.deepEqual(parseTimes(text), { start, end }, `time "${text}"`));

// ---------- what comes first ----------
const now = new Date(2026, 11, 22, 12, 0);
const course = (...lessons) => ({ id: "c", title: "Web", description: "", sections: [{ id: "s", lessons }] });
const work = (id, dueDate) => ({ id, type: "assignment", title: id, dueDate, ctaLabel: "Submit assignment" });
const data = (part = {}) => ({
    uid: "me",
    events: [],
    courses: [],
    tasks: [],
    posts: [],
    requests: [],
    profile: { assignments: [], courseProgress: {} },
    ...part
});
const first = (part, at = now) => getHomeItems(data(part), at).find(isOpen);
const session = (date, timeRange, joinLink = "https://meet.example") => ({ id: "e", title: "Talk", date, timeRange, joinLink });

const late = first({ events: [session("2026-12-22", "5 PM")], courses: [course(work("old", "2026-12-14"), work("new", "2026-12-23"))] });
assert.equal(late.id, "assignment:old", "late work comes before a session later today");
assert.equal(late.day, "2026-12-22", "late work moves to today");
assert.equal(late.status, "was due on 14 December");
const joined = { metadata: { creationTime: new Date(2026, 11, 20, 9, 0).toUTCString() } };
assert.equal(first({ user: joined, courses: [course(work("old", "2026-12-14"), work("new", "2026-12-21"))] }).id, "assignment:new", "work from before someone joined is not late");
assert.ok(!getHomeItems(data({ user: joined, courses: [course(work("old", "2026-12-14"))] }), now).find(({ id }) => id === "assignment:old").isLate);

const live = first({ events: [session("2026-12-22", "11:30 AM to 12:30 PM")], courses: [course(work("old", "2026-12-14"))] });
assert.deepEqual([live.id, live.status, live.actions[0].label], ["session:e", "happening now", "Join session"], "a running session comes first");
assert.equal(first({ events: [session("2026-12-22", "12:40 PM")] }).status, "starts in 40 minutes");
assert.equal(first({ events: [session("2026-12-22", "9 AM to 10 AM")] })?.id, "step:profile", "a session that is over is no longer open");
assert.equal(first({ events: [session("2026-12-23", "5 PM")] }).status, "tomorrow at 5:00 PM");
assert.equal(first({ events: [session("2026-12-23", "5 PM")] }).actions[0].label, "See details", "joining waits for the day itself");
assert.equal(first({ events: [session("2026-12-23", "TBA")], courses: [course(work("new", "2026-12-25"))] }).status, "due on Friday", "work comes before a session on another day");
assert.equal(first({ tasks: [{ id: "t", title: "Task" }], courses: [course(work("far", "2027-02-01"))] }).id, "task:t", "work that is weeks away can wait");
assert.equal(first({ courses: [course(work("sent", "2026-12-14"))], profile: { assignments: [{ id: "sent", status: "submitted" }], courseProgress: {} } }).id, "step:profile", "sent work waits for the teacher");
assert.equal(first({ courses: [course({ id: "l", type: "video", title: "Loops" })] }).status, "first in Web");
console.log("ok   the most urgent thing comes first");

// ---------- depth ----------
const lessons = Array.from({ length: 10 }, (_, index) => ({ id: `l${index}`, type: "video", title: "x" }));
const all = { assignments: [], stats: { attendedEvents: 2 }, courseProgress: { c: { completedContentIds: lessons.map(({ id }) => id) } } };
const depth = getDepth(all, [course(...lessons)], 1);
assert.equal(depth.metres, 10 * 10 + 50 + 50 + 2 * 15, "lessons, the finished course, a project and two sessions");
assert.deepEqual([depth.zone.level, depth.toNext, depth.next.level], ["Intermediate", 770, "Advanced"]);
assert.equal(getDepth({ assignments: [], stats: {} }, [], 0).zone.level, "Beginner");
assert.equal(getDepth({ assignments: [], stats: {}, teacherManagedStats: { submittedProjects: 4 } }, [], 0).metres, 200, "a number set by a teacher counts");
assert.equal(getDepth({ assignments: [], stats: { attendedEvents: 900 } }, [], 0).next, undefined, "nothing is deeper than the abyss");
console.log("ok   the depth matches the zones");

// ---------- courses ----------
const { getCoursePicture, getNextItem, normalizeEmbedUrl } = await import("../course-content.js");
const web = course(...lessons.slice(0, 3));
assert.equal(getNextItem(web, { assignments: [{ id: "l1", status: "submitted" }], courseProgress: { c: { completedContentIds: ["l0"] } } }).id, "l2", "handed-in work is not the next thing to do");
assert.equal(getNextItem(web, all), undefined, "a finished course has nothing next");
for (const link of ["https://youtu.be/ER9SspLe4Hg?si=x", "https://www.youtube.com/watch?v=ER9SspLe4Hg&t=3", "https://youtube.com/shorts/ER9SspLe4Hg", "https://www.youtube.com/live/ER9SspLe4Hg?feature=share"]) {
    assert.equal(normalizeEmbedUrl(link), "https://www.youtube.com/embed/ER9SspLe4Hg", link);
}
assert.doesNotMatch(normalizeEmbedUrl("javascript:alert(1)//youtube.com/embed/x"), /javascript/);
assert.match(getCoursePicture({ imageUrl: "images/session.png", playerEmbedUrl: "https://www.youtube.com/embed/ER9SspLe4Hg" }), /ER9SspLe4Hg/);
assert.equal(getCoursePicture({ imageUrl: "https://x.com/a.png", playerEmbedUrl: "https://www.youtube.com/embed/ER9SspLe4Hg" }), "https://x.com/a.png", "a teacher's own picture wins");
console.log("ok   courses go on at the right lesson and play the right video");
