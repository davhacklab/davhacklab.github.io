// Run: node scripts/check-teacher.mjs
// Checking work must reach the student, and a teacher must never lose or fix a number by accident.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// The browser loads Firebase from a web address. Node only needs the names to exist.
globalThis.document = globalThis.window = new EventTarget();
registerHooks({
    resolve: (url, context, next) => (url.startsWith("https://www.gstatic.com/")
        ? { url: `data:text/javascript,${encodeURIComponent("const f=()=>({});export{" + ["initializeApp", "getApp", "getAuth"].map((name) => `f as ${name}`).join(",") + "};export const getApps=()=>[];")}`, shortCircuit: true }
        : next(url, context))
});
const { changeStudent, getPeople, getWaiting, getWork, markAsChecked, toLink, toTimeFields, toTimeRange } = await import("../teacher-items.js");
const { normalizeCourses } = await import("../course-content.js");
const { normalizeStudentProfile } = await import("../portal-data.js");
const { getAssignments, parseTimes } = await import("../home-items.js");

const courses = normalizeCourses([{ id: "c", title: "Web", sections: [{ id: "s", lessons: [{ id: "l", title: "Tags" }, { id: "a", type: "assignment", title: "Page", points: "20" }] }] }]);
const handIn = (id, submittedAt, more) => ({ id, title: id, source: "course-assignment", courseId: "c", points: "20", status: "submitted", reviewStatus: "submitted", submissionUrl: "https://x.com", submittedAt, ...more });
const student = (userId, assignments, more) => ({ userId, profile: normalizeStudentProfile({ displayName: userId, assignments, ...more }) });
const students = [
    student("Diya", [handIn("a", "2026-12-20T08:00:00Z"), { id: "t", title: "Task", source: "task", status: "completed" }]),
    student("Aarav", [handIn("a", "2026-12-18T08:00:00Z")], { stats: { attendedEvents: 4 } }),
    student("Mira", [handIn("a", "2026-12-01T08:00:00Z", { status: "completed", reviewStatus: "verified", reviewedAt: "2026-12-02T08:00:00Z" })])
];
const people = getPeople({ students, courses, projects: [{ ownerId: "Diya" }] });
const work = getWork(people);
assert.deepEqual(work.map(({ name, isWaiting }) => [name, isWaiting]), [["Aarav", true], ["Diya", true], ["Mira", false]], "oldest first, tasks do not count");
assert.deepEqual(people.map(({ name, depth }) => [name, depth.metres]), [["Mira", 0], ["Aarav", 60], ["Diya", 75]]);

const questions = [{ id: "1", title: "New?", authorId: "x", createdAt: "2026-12-20" }, { id: "2", title: "Old?", authorId: "x", createdAt: "2026-12-10" }, { id: "3", authorId: "x", answers: { y: {} } }, { id: "4", authorId: "me" }];
const waiting = getWaiting({ work, requests: [{ fromUserId: "r" }], questions, uid: "me" }, new Date(2026, 11, 21, 12));
assert.deepEqual(waiting.map(({ id }) => id), ["work:Aarav:a", "work:Diya:a", "request:r", "question:2", "question:1"]);
assert.equal(waiting[1].note, "Diya, yesterday");
console.log("ok   waiting work, requests and open questions stand in order");

const checked = markAsChecked(students[1].profile, work[0].assignment, { awardedPoints: 0, teacherFeedback: "Add a title" }, courses);
assert.equal(checked.stats.completedAssignments, 1);
assert.equal(checked.stats.attendedEvents, 4);
const [seen] = getAssignments({ courses, profile: normalizeStudentProfile(checked) }, new Date());
assert.deepEqual([seen.isDone, seen.status, seen.detail], [true, "done", "Your teacher says: Add a title"], "0 points stay 0 points");
assert.equal(getAssignments({ courses, profile: normalizeStudentProfile(markAsChecked(students[1].profile, work[0].assignment, { awardedPoints: 15, teacherFeedback: "" }, courses)) }, new Date())[0].status, "done, 15 points");
console.log("ok   checked work reaches the student");

const changed = changeStudent(checked, { teacherTags: ["Kind"], numbers: { attendedEvents: 5 } }, courses);
assert.deepEqual([changed.teacherTags, changed.teacherManagedStats, changed.stats.completedAssignments], [["Kind"], { attendedEvents: 5 }, 1], "only the changed number is fixed");
const fixed = changeStudent(changed, { teacherTags: [], numbers: { completedAssignments: 7 } }, courses);
assert.deepEqual([fixed.stats.completedAssignments, fixed.teacherManagedStats], [7, { attendedEvents: 5, completedAssignments: 7 }]);
console.log("ok   only numbers the teacher changed are fixed");

assert.deepEqual(toTimeFields("3:30 PM to 4:30 PM"), { start: "15:30", end: "16:30" });
assert.deepEqual(toTimeFields("After school"), { start: "", end: "" });
[["15:30", "16:30"], ["09:00", ""], ["00:15", "12:00"]].forEach(([start, end]) => {
    assert.deepEqual(toTimeFields(toTimeRange(start, end)), { start, end });
});
assert.equal(parseTimes(toTimeRange("15:30", "")).start, 930);
assert.deepEqual(["community.html#askforge", "github.com/me", "javascript:alert(1)", "hello there", "../x.html"].map(toLink), ["community.html#askforge", "https://github.com/me", "", "", ""]);
console.log("ok   times and links survive a save");
