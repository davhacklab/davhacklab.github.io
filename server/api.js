// Every request for data comes through here. Who is asking is read from the login token, never from what was sent.
import { inTransaction } from "./database.js";
import { HttpError, KINDS, OPEN_FIELDS, TEAM_FIELDS, checkId, checkPicture, isClass, isRealName, pick, protectProfile } from "./fields.js";
import { hasBadWords } from "./moderation.js";

const CONTENT = new Set(["overviewTasks", "resources", "videoCourses", "events", "authorityArticles", "dashboardAnnouncement"]);
const LIKED = new Set(["posts", "projects"]);
const AUTHOR_NAME = { articles: "author", projects: "ownerName" };
const MAX_BODY = 1024 * 1024;
const MAX_PROFILE = 200000;
const WRITES_PER_MINUTE = 60;

async function readBody(request) {
    const parts = [];
    let size = 0;
    for await (const part of request) {
        size += part.length;
        if (size > MAX_BODY) throw new HttpError(413, "That is too big to save.");
        parts.push(part);
    }
    try {
        return JSON.parse(Buffer.concat(parts).toString("utf8") || "{}");
    } catch {
        throw new HttpError(400, "That could not be read.");
    }
}

export function createApi({ db, verifyToken, teacherEmails }) {
    const teachers = new Set(teacherEmails.map((email) => email.trim().toLowerCase()).filter(Boolean));
    const read = async (sql, values = []) => (await db.execute(sql, values))[0];

    // shortcut: change counters and the write limit live in memory, move them to the database if the site ever runs as several processes
    const start = Date.now().toString(36);
    const changes = new Map();
    const writes = new Map();
    const changed = (...topics) => topics.forEach((topic) => changes.set(topic, (changes.get(topic) || 0) + 1));

    function limitWrites(uid) {
        const minute = Math.floor(Date.now() / 60000);
        const entry = writes.get(uid);
        if (entry?.minute === minute) {
            entry.count += 1;
            if (entry.count > WRITES_PER_MINUTE) throw new HttpError(429, "That is a lot at once. Wait a minute, then try again.");
            return;
        }
        if (writes.size > 1000) writes.clear();
        writes.set(uid, { minute, count: 1 });
    }

    const onlyTeachers = (me) => {
        if (!me.isTeacher) throw new HttpError(403, "Only teachers can do this.");
    };

    // Whoever writes something others can read has a confirmed email, a name and a class. Returns the name to show.
    async function getWriter(me, sentName) {
        if (!me.isVerified) throw new HttpError(403, "Confirm your email first. Nothing was posted yet.", "verify-email");
        if (me.isTeacher) return sentName;
        const { displayName, classSection } = (await getProfile(me.uid)).value || {};
        if (!isRealName(displayName) || !isClass(classSection)) throw new HttpError(403, "Tell us your name and class first. Nothing was posted yet.", "add-identity");
        return displayName;
    }

    function checkWords(fields) {
        if (Object.values(fields).flat().some((value) => typeof value === "string" && hasBadWords(value))) {
            throw new HttpError(422, "This has a gaali or a rude word in it. Take it out, then post again.", "bad-words");
        }
    }

    async function getRecord(kind, id, connection = db) {
        const [[row]] = await connection.execute("SELECT owner FROM records WHERE kind = ? AND id = ?", [kind, checkId(id)]);
        if (!row) throw new HttpError(404, "This is no longer here.");
        return row;
    }

    async function listRecords(kind) {
        const rows = await read(`SELECT id, parent, data FROM records WHERE kind = ? ORDER BY created_at DESC${kind === "posts" ? " LIMIT 50" : ""}`, [kind]);
        const records = new Map(rows.map((row) => [row.id, JSON.parse(row.data)]));
        if (LIKED.has(kind)) {
            (await read("SELECT record_id, user_id FROM likes WHERE kind = ?", [kind])).forEach((like) => {
                const record = records.get(like.record_id);
                if (record) (record.likes ||= {})[like.user_id] = true;
            });
        }
        if (kind === "questions") {
            (await read("SELECT id, parent, data FROM records WHERE kind = 'answers'")).forEach((answer) => {
                const question = records.get(answer.parent);
                if (question) (question.answers ||= {})[answer.id] = JSON.parse(answer.data);
            });
        }
        return [...records.values()];
    }

    async function addRecord(me, kind, body) {
        const { owner, fields } = KINDS[kind];
        const id = checkId(body.id);
        const nameField = AUTHOR_NAME[kind] || "authorName";
        const written = pick(fields, body);
        written[nameField] = await getWriter(me, written[nameField]);
        checkWords(written);
        const record = { ...written, id, [owner]: me.uid, createdAt: new Date().toISOString() };
        const role = me.isTeacher ? "teacher" : "student";
        if (owner === "authorId" && kind !== "articles") record.authorRole = role;
        if (kind === "articles") record.role = "student";
        if (kind === "projects") record.isFeatured = me.isTeacher && body.isFeatured === true;
        const media = kind === "posts" && body.mediaDataUrl ? checkPicture(body.mediaDataUrl) : "";
        if (kind === "posts") {
            if (!record.text && !media) throw new HttpError(400, "The post is empty.");
            record.hasMedia = Boolean(media);
        }
        const parent = kind === "answers" ? checkId(body.questionId) : "";

        await inTransaction(db, async (connection) => {
            if (parent) await getRecord("questions", parent, connection);
            await connection.execute("INSERT INTO records (kind, id, owner, parent, created_at, data) VALUES (?, ?, ?, ?, ?, ?)", [kind, id, me.uid, parent, record.createdAt, JSON.stringify(record)]);
            if (media) await connection.execute("INSERT INTO pictures (post_id, data) VALUES (?, ?)", [id, media]);
        });
        changed(kind === "answers" ? "questions" : kind);
        return record;
    }

    async function removeRecord(me, kind, id) {
        await inTransaction(db, async (connection) => {
            const { owner } = await getRecord(kind, id, connection);
            if (owner !== me.uid && !me.isTeacher) throw new HttpError(403, "This belongs to someone else.");
            await connection.execute("DELETE FROM records WHERE kind = ? AND id = ?", [kind, id]);
            await connection.execute("DELETE FROM likes WHERE kind = ? AND record_id = ?", [kind, id]);
            if (kind === "posts") await connection.execute("DELETE FROM pictures WHERE post_id = ?", [id]);
            if (kind === "questions") await connection.execute("DELETE FROM records WHERE kind = 'answers' AND parent = ?", [id]);
        });
        changed(kind === "answers" ? "questions" : kind);
    }

    async function getContent(name) {
        const [row] = await read("SELECT data, version FROM content WHERE name = ?", [name]);
        return row ? { value: JSON.parse(row.data), version: row.version } : { value: null, version: 0 };
    }

    // Saves only on top of the version the person saw.
    async function saveVersion(table, key, version, columns) {
        const names = Object.keys(columns);
        if (!Number.isInteger(version) || version < 0) throw new HttpError(400, "The version is missing.");
        if (version === 0) {
            await read(`INSERT INTO ${table} (${[key[0], ...names, "version"].join(", ")}) VALUES (?, ${names.map(() => "?").join(", ")}, 1)`, [key[1], ...Object.values(columns)]);
        } else {
            const result = await read(`UPDATE ${table} SET ${names.map((name) => `${name} = ?`).join(", ")}, version = version + 1 WHERE ${key[0]} = ? AND version = ?`, [...Object.values(columns), key[1], version]);
            if (!result.affectedRows) throw new HttpError(409, "Someone else saved this first.");
        }
        return version + 1;
    }

    async function getProfile(uid) {
        const [row] = await read("SELECT data, version FROM profiles WHERE user_id = ?", [checkId(uid)]);
        return row ? { value: JSON.parse(row.data), version: row.version } : { value: null, version: 0 };
    }

    async function saveProfile(me, uid, { value, version }) {
        const isOwn = uid === me.uid;
        if (!isOwn) onlyTeachers(me);
        if (!value || typeof value !== "object" || Array.isArray(value)) throw new HttpError(400, "Nothing was sent.");
        const saved = await getProfile(uid);
        if (!isOwn && !saved.value) throw new HttpError(404, "This student is no longer here.");

        const email = isOwn ? me.email : saved.value.email || "";
        let next = { ...value, ...pick({ displayName: OPEN_FIELDS.name }, value), email, role: "student", updatedAt: new Date().toISOString() };
        if (!me.isTeacher) {
            const courses = (await getContent("videoCourses")).value;
            const assignmentIds = (Array.isArray(courses) ? courses : []).flatMap((course) => course.sections || [])
                .flatMap((section) => section.lessons || []).filter(({ type }) => type === "assignment").map(({ id }) => id);
            next = protectProfile(next, saved.value || {}, new Set(assignmentIds));
        }
        // Posts show this name, so it follows the same rules as a post.
        if (!me.isTeacher && next.displayName !== saved.value?.displayName) checkWords({ name: next.displayName });
        const data = JSON.stringify(next);
        if (data.length > MAX_PROFILE) throw new HttpError(413, "That is too big to save.");
        const nextVersion = await saveVersion("profiles", ["user_id", uid], version, { email, data });
        changed("profiles", `profile/${uid}`);
        return { value: next, version: nextVersion };
    }

    const toRequest = (row) => ({ ...JSON.parse(row.data), fromUserId: row.from_user, toUserId: row.to_user, status: row.status, ...(row.to_email && { toUserEmail: row.to_email }) });

    async function askToTeamUp(me, to, body) {
        if (checkId(to) === me.uid) throw new HttpError(400, "You cannot ask yourself.");
        const fields = pick(TEAM_FIELDS, body);
        fields.fromUserName = await getWriter(me, fields.fromUserName);
        checkWords(fields);
        const about = fields.projectTitle ? `on ${fields.projectTitle}` : fields.lane ? `in ${fields.lane}` : "on a DHIVE project";
        const data = JSON.stringify({ ...fields, fromUserEmail: me.email, note: `${fields.fromUserName} wants to collaborate with you ${about}.`, createdAt: new Date().toISOString() });
        // A new request, or a second try after a no. Anything else stays as it is.
        const again = await read("UPDATE team_requests SET status = 'pending', to_email = '', data = ? WHERE to_user = ? AND from_user = ? AND status = 'declined'", [data, to, me.uid]);
        if (!again.affectedRows) await read("INSERT INTO team_requests (to_user, from_user, status, data) VALUES (?, ?, 'pending', ?)", [to, me.uid, data]);
        changed(`team/${to}`, `team/${me.uid}`);
    }

    async function answerRequest(me, from, { status }) {
        if (!["accepted", "declined"].includes(status)) throw new HttpError(400, "Say yes or no.");
        // The sender sees this email only after a yes.
        const result = await read("UPDATE team_requests SET status = ?, to_email = ? WHERE to_user = ? AND from_user = ?", [status, status === "accepted" ? me.email : "", me.uid, checkId(from)]);
        if (!result.affectedRows) throw new HttpError(404, "This request is no longer here.");
        changed(`team/${from}`, `team/${me.uid}`);
    }

    async function route(me, method, [area, name, id, extra], getBody) {
        const action = `${method} ${area}`;
        if (area === "records" && Object.hasOwn(KINDS, name)) {
            if (method === "GET" && !id && name !== "answers") return listRecords(name);
            if (method === "POST" && !id) return addRecord(me, name, await getBody());
            if (method === "DELETE" && id && !extra) return removeRecord(me, name, id);
            if (method === "PATCH" && name === "posts" && id && !extra) {
                const { text } = pick({ text: KINDS.posts.fields.text }, await getBody());
                await getWriter(me);
                checkWords({ text });
                await inTransaction(db, async (connection) => {
                    const [[row]] = await connection.execute("SELECT owner, data FROM records WHERE kind = 'posts' AND id = ? FOR UPDATE", [checkId(id)]);
                    if (!row) throw new HttpError(404, "This post is no longer here.");
                    if (row.owner !== me.uid) throw new HttpError(403, "This belongs to someone else.");
                    await connection.execute("UPDATE records SET data = ? WHERE kind = 'posts' AND id = ?", [JSON.stringify({ ...JSON.parse(row.data), text }), id]);
                });
                return changed("posts");
            }
            if (extra === "like" && LIKED.has(name) && (method === "PUT" || method === "DELETE")) {
                await getRecord(name, id);
                await read(method === "PUT" ? "INSERT IGNORE INTO likes (kind, record_id, user_id) VALUES (?, ?, ?)" : "DELETE FROM likes WHERE kind = ? AND record_id = ? AND user_id = ?", [name, id, me.uid]);
                return changed(name);
            }
        }
        if (area === "content" && CONTENT.has(name) && !id) {
            if (method === "GET") return getContent(name);
            if (method === "PUT") {
                onlyTeachers(me);
                const { value, version } = await getBody();
                if (!value || typeof value !== "object") throw new HttpError(400, "Nothing was sent.");
                const nextVersion = await saveVersion("content", ["name", name], version, { data: JSON.stringify(value) });
                changed(`content/${name}`);
                return { version: nextVersion };
            }
        }
        if (action === "GET me") return { isListed: teachers.has(me.email.toLowerCase()), isTeacher: me.isTeacher };
        if (action === "GET changes") {
            const own = [`profile/${me.uid}`, `team/${me.uid}`];
            const topics = [...changes].filter(([topic]) => own.includes(topic) || !/^(profile|team)\//.test(topic));
            return { start, topics: Object.fromEntries(topics) };
        }
        if (action === "GET pictures" && name) {
            const [row] = await read("SELECT data FROM pictures WHERE post_id = ?", [checkId(name)]);
            return { dataUrl: row?.data || "" };
        }
        if (action === "GET profiles") {
            if (!name) {
                onlyTeachers(me);
                return (await read("SELECT user_id, email, data FROM profiles")).filter(({ email }) => !teachers.has(email.toLowerCase()))
                    .map((row) => ({ userId: row.user_id, profile: JSON.parse(row.data) }));
            }
            if (name !== me.uid) onlyTeachers(me);
            return getProfile(name);
        }
        if (action === "PUT profiles" && name) return saveProfile(me, checkId(name), await getBody());
        if (area === "team") {
            if (method === "GET" && !name) {
                const [open, inbox, sent] = await Promise.all([
                    read("SELECT user_id FROM team_open WHERE user_id = ?", [me.uid]),
                    read("SELECT * FROM team_requests WHERE to_user = ?", [me.uid]),
                    read("SELECT * FROM team_requests WHERE from_user = ?", [me.uid])
                ]);
                return { isOpenToCollaborate: Boolean(open.length), inbox: inbox.map(toRequest), sent: sent.map(toRequest) };
            }
            if (name === "open") {
                if (method === "GET") return (await read("SELECT * FROM team_open")).map((row) => ({ userId: row.user_id, name: row.name, avatar: row.avatar }));
                if (method === "DELETE") return void await read("DELETE FROM team_open WHERE user_id = ?", [me.uid]);
                if (method === "PUT") {
                    const { name: ownName, avatar } = pick(OPEN_FIELDS, await getBody());
                    const shownName = await getWriter(me, ownName);
                    checkWords({ shownName });
                    return void await read("REPLACE INTO team_open (user_id, name, avatar) VALUES (?, ?, ?)", [me.uid, shownName, avatar]);
                }
            }
            if (name === "requests" && id && method === "PUT") return askToTeamUp(me, id, await getBody());
            if (name === "requests" && id && method === "PATCH") return answerRequest(me, id, await getBody());
        }
        throw new HttpError(404, "There is nothing here.");
    }

    return async function handle(request, response) {
        let status = 200;
        let reply;
        try {
            const token = /^Bearer (.+)$/.exec(request.headers.authorization || "")?.[1];
            const person = token && await verifyToken(token).catch(() => null);
            if (!person) throw new HttpError(401, "Please log in again.");
            const me = { ...person, isTeacher: person.isVerified && teachers.has(person.email.toLowerCase()) };
            if (request.method !== "GET") limitWrites(me.uid);
            const path = new URL(request.url, "http://x").pathname.split("/").slice(2).map(decodeURIComponent);
            reply = await route(me, request.method, path, () => readBody(request)) ?? {};
        } catch (error) {
            const isTaken = error.code === "ER_DUP_ENTRY";
            status = error.status || (isTaken ? 409 : error instanceof URIError ? 400 : 500);
            reply = { error: isTaken ? "This is already saved." : error.status ? error.message : "Something went wrong here. Please try again.", ...(error.status && error.code && { code: error.code }) };
            if (status === 500) console.error(request.method, request.url.split("?")[0], error);
        }
        // The rest of a refused upload is never read, so this connection cannot be used again.
        response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", ...(status === 413 && { Connection: "close" }) });
        response.end(JSON.stringify(reply));
    };
}
