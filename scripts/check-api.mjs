// Checks who may do what, against a real but empty test database.
// Run: DB_NAME=dhive_test DB_USER=... DB_PASSWORD=... node scripts/check-api.mjs
import http from "node:http";
import { createApi } from "../server/api.js";
import { openDatabase } from "../server/database.js";
import { importFirebase } from "./import-firebase.mjs";

const { DB_HOST = "127.0.0.1", DB_PORT = "3306", DB_NAME = "", DB_USER, DB_PASSWORD } = process.env;
if (!DB_NAME.endsWith("_test")) throw new Error("This empties the database first, so its name must end in _test.");
const db = await openDatabase({ host: DB_HOST, port: Number(DB_PORT), database: DB_NAME, user: DB_USER, password: DB_PASSWORD });
for (const table of ["records", "likes", "pictures", "content", "profiles", "team_open", "team_requests"]) await db.query(`DELETE FROM ${table}`);

const PEOPLE = {
    a: { uid: "a", email: "a@example.com", isVerified: true },
    A: { uid: "A", email: "big@example.com", isVerified: true },
    b: { uid: "b", email: "b@example.com", isVerified: true },
    t: { uid: "t", email: "Ms.Kapoor@example.com", isVerified: true },
    fake: { uid: "fake", email: "ms.kapoor@example.com", isVerified: false },
    busy: { uid: "busy", email: "busy@example.com", isVerified: true }
};
const handle = createApi({ db, teacherEmails: ["ms.kapoor@example.com", ""], verifyToken: async (token) => { if (!PEOPLE[token]) throw new Error("no"); return PEOPLE[token]; } });
const server = http.createServer(handle);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const send = async (who, method, path, body) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/${path}`, { method, headers: who ? { Authorization: `Bearer ${who}` } : {}, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
};

let failed = 0;
const check = (name, isRight) => { if (!isRight) failed += 1; console.log(isRight ? "ok  " : "FAIL", name); };
const status = async (name, expected, ...request) => { const reply = await send(...request); check(`${name} (${reply.status})`, reply.status === expected); return reply.body; };
const post = (id, more) => ({ id, authorName: "X", authorAvatar: "images/avatar.png", text: "hi", ...more });

// logged out
for (const path of ["records/posts", "content/events", "me", "changes", "profiles", "profiles/a", "team", "team/open", "pictures/p1"]) await status(`logged out: ${path}`, 401, "", "GET", path);
await status("a made-up token", 401, "zzz", "GET", "me");

// who may write
const isAsked = (name, code, reply) => check(`${name} (${reply.status})`, reply.status === (code === "bad-words" ? 422 : 403) && reply.body.code === code);
const introduce = (uid, displayName, classSection = "9-B") => db.query("REPLACE INTO profiles (user_id, email, data, version) VALUES (?, ?, ?, 1)", [uid, PEOPLE[uid].email, JSON.stringify({ displayName, classSection })]);
isAsked("an unconfirmed email cannot post", "verify-email", await send("fake", "POST", "records/posts", post("p0")));
isAsked("no name and class, no post", "add-identity", await send("a", "POST", "records/posts", post("p0")));
await introduce("a", "Aarav", "");
isAsked("a name without a class", "add-identity", await send("a", "POST", "records/posts", post("p0")));
await introduce("a", "1234");
isAsked("a name without letters", "add-identity", await send("a", "POST", "records/posts", post("p0")));
isAsked("no question either", "add-identity", await send("a", "POST", "records/questions", post("q0", { title: "Why?" })));
isAsked("no team request either", "add-identity", await send("a", "PUT", "team/requests/b", { fromUserName: "A", toUserName: "B" }));
isAsked("not on the team list either", "add-identity", await send("a", "PUT", "team/open", { name: "A" }));
await introduce("a", "Aarav"); await introduce("A", "Big"); await introduce("b", "Bela", "11 Science");
isAsked("a gaali in a post", "bad-words", await send("a", "POST", "records/posts", post("p0", { text: "tu chutiya hai" })));
isAsked("a gaali in an article", "bad-words", await send("a", "POST", "records/articles", { id: "s0", author: "A", title: "T", body: "f**k" }));
isAsked("a gaali in a partner's name", "bad-words", await send("a", "POST", "records/projects", { id: "x0", ownerName: "A", title: "T", collaboratorNames: ["harami"] }));
isAsked("a gaali as a name", "bad-words", await send("a", "PUT", "profiles/a", { version: 1, value: { displayName: "Harami" } }));
check("nothing of that was saved", !(await db.query("SELECT id FROM records"))[0].length);

// posts
const made = await status("student posts", 200, "a", "POST", "records/posts", post("p1", { authorId: "b", authorName: "Ms Kapoor", authorRole: "teacher", createdAt: "1999", secret: 1 }));
check("the server names the author, role and time", made.authorId === "a" && made.authorName === "Aarav" && made.authorRole === "student" && made.createdAt.startsWith("20") && !("secret" in made));
await status("same id again", 409, "b", "POST", "records/posts", post("p1"));
await status("empty post", 400, "a", "POST", "records/posts", post("p9", { text: " " }));
await status("very long post", 400, "a", "POST", "records/posts", post("p9", { text: "x".repeat(2001) }));
await status("javascript: picture link", 400, "a", "POST", "records/posts", post("p9", { authorAvatar: "javascript:alert(1)" }));
await status("a file that is no picture", 400, "a", "POST", "records/posts", post("p9", { mediaDataUrl: "data:image/svg+xml;base64,AAAA" }));
await status("post with a picture", 200, "a", "POST", "records/posts", post("p2", { text: "", mediaDataUrl: "data:image/jpeg;base64,AAAA" }));
check("the picture comes back", (await send("b", "GET", "pictures/p2")).body.dataUrl === "data:image/jpeg;base64,AAAA");
await status("someone else edits a post", 403, "b", "PATCH", "records/posts/p1", { text: "no" });
await status("a teacher edits a student's post", 403, "t", "PATCH", "records/posts/p1", { text: "no" });
isAsked("a gaali added later", "bad-words", await send("a", "PATCH", "records/posts/p1", { text: "bhosdike" }));
await status("owner edits", 200, "a", "PATCH", "records/posts/p1", { text: "changed 🌊" });
await status("someone else deletes", 403, "b", "DELETE", "records/posts/p1");
await status("ids differ by capital letters", 403, "A", "DELETE", "records/posts/p1");
await status("unverified teacher deletes", 403, "fake", "DELETE", "records/posts/p1");
await send("b", "PUT", "records/posts/p1/like"); await send("b", "PUT", "records/posts/p1/like");
let posts = (await send("a", "GET", "records/posts")).body;
check("a like counts once, text and emoji stay", Object.keys(posts.find(({ id }) => id === "p1").likes).join() === "b" && posts.find(({ id }) => id === "p1").text === "changed 🌊");
await send("b", "DELETE", "records/posts/p1/like");
check("a like can be undone", !(await send("a", "GET", "records/posts")).body.find(({ id }) => id === "p1").likes);
await status("like a post that is gone", 404, "b", "PUT", "records/posts/none/like");
await status("teacher deletes a post", 200, "t", "DELETE", "records/posts/p2");
check("its picture goes too", (await send("b", "GET", "pictures/p2")).body.dataUrl === "");
check("a teacher's post says teacher", (await send("t", "POST", "records/posts", post("p3"))).body.authorRole === "teacher");

// questions, articles, projects
await status("question", 200, "a", "POST", "records/questions", post("q1", { title: "Why?" }));
await status("answer", 200, "b", "POST", "records/answers", post("a1", { questionId: "q1" }));
await status("answer to nothing", 404, "b", "POST", "records/answers", post("a2", { questionId: "zz" }));
check("the answer is inside its question", (await send("a", "GET", "records/questions")).body[0].answers.a1.authorId === "b");
await status("someone else deletes the answer", 403, "a", "DELETE", "records/answers/a1");
await status("owner deletes the question", 200, "a", "DELETE", "records/questions/q1");
check("its answers go too", (await db.query("SELECT id FROM records WHERE kind = 'answers'"))[0].length === 0);
await status("article without text", 400, "a", "POST", "records/articles", { id: "s1", author: "A", title: "T", body: "" });
await status("article", 200, "a", "POST", "records/articles", { id: "s1", author: "A", title: "T", body: "B" });
const project = { id: "x1", ownerName: "A", title: "Game", isFeatured: true };
check("a student cannot feature a project", (await send("a", "POST", "records/projects", project)).body.isFeatured === false);
check("a teacher can", (await send("t", "POST", "records/projects", { ...project, id: "x2" })).body.isFeatured === true);
await status("javascript: project link", 400, "a", "POST", "records/projects", { ...project, id: "x3", projectLink: "javascript:alert(1)" });

// what teachers write
await status("student edits events", 403, "a", "PUT", "content/events", { value: [], version: 0 });
await status("unverified teacher edits events", 403, "fake", "PUT", "content/events", { value: [], version: 0 });
await status("teacher saves courses", 200, "t", "PUT", "content/videoCourses", { value: [{ id: "c", sections: [{ lessons: [{ id: "as1", type: "assignment" }] }] }], version: 0 });
await status("teacher saves events", 200, "t", "PUT", "content/events", { value: [{ id: "e" }], version: 0 });
await status("teacher saves an old copy", 409, "t", "PUT", "content/events", { value: [], version: 0 });
await status("teacher empties the list", 200, "t", "PUT", "content/events", { value: [], version: 1 });
const events = (await send("a", "GET", "content/events")).body;
check("an emptied list stays empty", Array.isArray(events.value) && !events.value.length && events.version === 2);
await status("a list that does not exist", 404, "t", "PUT", "content/other", { value: [], version: 0 });

// profiles
await db.query("DELETE FROM profiles");
const work = { id: "as1", source: "course-assignment", status: "submitted", reviewStatus: "submitted", submissionUrl: "https://x.example" };
const profile = (more) => ({ displayName: "A", assignments: [], ...more });
let saved = await status("student makes a profile", 200, "a", "PUT", "profiles/a", { version: 0, value: profile({ email: "ms.kapoor@example.com", teacherTags: ["Star"], teacherManagedStats: { attendedEvents: 99 }, assignments: [work, { id: "task-1", source: "task", status: "completed" }] }) });
check("no own tags, numbers or false email", !saved.value.teacherTags.length && !Object.keys(saved.value.teacherManagedStats).length && saved.value.email === "a@example.com" && saved.value.assignments[1].status === "completed");
await status("a stale save", 409, "a", "PUT", "profiles/a", { version: 0, value: profile() });
await status("someone else reads it", 403, "b", "GET", "profiles/a");
await status("someone else changes it", 403, "b", "PUT", "profiles/a", { version: 1, value: profile() });
await status("a student lists everyone", 403, "a", "GET", "profiles");
await status("an unverified teacher lists everyone", 403, "fake", "GET", "profiles");
for (const cheat of [{ ...work, status: "completed", verifiedByTeacher: true, awardedPoints: 50 }, { id: "as1", source: "task", status: "completed" }]) {
    saved = (await send("a", "PUT", "profiles/a", { version: saved.version, value: profile({ assignments: [cheat] }) })).body;
    check(`a student cannot check their own work (${cheat.source})`, saved.value.assignments[0].status === "submitted" && saved.value.assignments[0].awardedPoints === 0);
}
const checked = { ...work, status: "completed", reviewStatus: "verified", verifiedByTeacher: true, awardedPoints: 20, teacherFeedback: "Good", reviewedAt: "2026" };
saved = await status("a teacher checks it", 200, "t", "PUT", "profiles/a", { version: saved.version, value: profile({ assignments: [checked], teacherTags: ["Star"] }) });
check("the student's email stays", saved.value.email === "a@example.com");
saved = (await send("a", "PUT", "profiles/a", { version: saved.version, value: { ...saved.value, bio: "Hi" } })).body;
check("checked work and tags survive a student's save", saved.value.assignments[0].awardedPoints === 20 && saved.value.teacherTags[0] === "Star" && saved.value.bio === "Hi");
await send("t", "PUT", "profiles/t", { version: 0, value: profile() });
check("teachers are not in the student list", (await send("t", "GET", "profiles")).body.map(({ userId }) => userId).join() === "a");

// teaming up
await introduce("a", "Aarav");
await introduce("b", "Bela");
const ask = { fromUserName: "A", toUserName: "B", projectTitle: "Game" };
await status("ask yourself", 400, "a", "PUT", "team/requests/a", ask);
await status("ask", 200, "a", "PUT", "team/requests/b", ask);
await status("ask twice", 409, "a", "PUT", "team/requests/b", ask);
check("the other email is hidden before a yes", !("toUserEmail" in (await send("a", "GET", "team")).body.sent[0]));
await status("answer your own request", 404, "a", "PATCH", "team/requests/b", { status: "accepted" });
await send("b", "PATCH", "team/requests/a", { status: "declined" });
await status("ask again after a no", 200, "a", "PUT", "team/requests/b", ask);
await status("say yes", 200, "b", "PATCH", "team/requests/a", { status: "accepted" });
check("then the email shows", (await send("a", "GET", "team")).body.sent[0].toUserEmail === "b@example.com");
check("nobody else sees the request", !(await send("A", "GET", "team")).body.inbox.length);
const topics = Object.keys((await send("A", "GET", "changes")).body.topics);
check("changes do not name other people", !topics.some((topic) => /^(profile|team)\//.test(topic)));

// bad input
await status("broken text", 400, "a", "POST", "records/posts", "{oops");
await status("broken address", 400, "a", "GET", "records/%E0%A4%A");
await status("too big", 413, "a", "POST", "records/posts", "x".repeat(1100000)).catch(() => check("too big: the connection was closed", true));
await status("odd id", 400, "a", "DELETE", "records/posts/' OR 1=1");
await status("a name every object has", 404, "a", "GET", "records/constructor");
let last;
for (let count = 0; count < 61; count += 1) last = await send("busy", "PUT", "records/posts/p1/like");
check("too many saves in a minute are refused", last.status === 429);

// the copy from Firebase
const old = { portalContent: { overviewTasks: false, askForgeQuestions: { q5: { ...post("q5"), authorId: "a", title: "T", createdAt: "2026-01-01T00:00:00.000Z", answers: { a5: { ...post("a5"), authorId: "b" } } } } }, portalCommunity: { general: { o1: { ...post("o1"), authorId: "a", likes: { b: true } }, broken: { text: "no author" } } } };
const first = await importFirebase(db, old), second = await importFirebase(db, old);
check("the copy adds everything and names what is broken", first.records.added === 3 && first.records.skipped.length === 1 && first.likes.added === 1);
check("copying twice adds nothing", second.records.added === 0 && second.likes.added === 0 && second.content.added === 0);

server.close();
await db.end();
console.log(failed ? `${failed} failed` : "All good");
process.exitCode = failed ? 1 : 0;
