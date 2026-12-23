// Copies a Firebase export into the database. Running it twice is safe: what is already there stays.
// Run: node --env-file=.env scripts/import-firebase.mjs path/to/export.json
import fs from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { openDatabase } from "../server/database.js";
import { KINDS, OPEN_FIELDS, TEAM_FIELDS, checkId, checkPicture, pick } from "../server/fields.js";

const entries = (value) => Object.entries(value || {}).filter(([, entry]) => entry && typeof entry === "object");

export async function importFirebase(db, data) {
    const counts = {};
    // One broken entry must not stop the rest. The report names it.
    async function add(table, name, makeRow) {
        const count = counts[table] ||= { added: 0, alreadyThere: 0, skipped: [] };
        let row;
        try {
            row = makeRow();
        } catch (error) {
            count.skipped.push(`${name}: ${error.message}`);
            return;
        }
        const columns = Object.keys(row);
        const [result] = await db.execute(`INSERT IGNORE INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`, Object.values(row));
        count[result.affectedRows ? "added" : "alreadyThere"] += 1;
    }

    async function addRecords(kind, source, parent = "") {
        const { owner, fields } = KINDS[kind];
        for (const [id, entry] of entries(source)) {
            await add("records", `${kind}/${id}`, () => {
                const time = new Date(entry.createdAt || 0);
                const createdAt = Number.isNaN(time.getTime()) ? new Date(0).toISOString() : time.toISOString();
                const record = { ...pick(fields, entry), id: checkId(id), [owner]: checkId(entry[owner]), createdAt };
                if (kind === "articles") record.role = "student";
                else if (kind === "projects") record.isFeatured = entry.isFeatured === true;
                else record.authorRole = entry.authorRole === "teacher" ? "teacher" : "student";
                if (kind === "posts") record.hasMedia = entry.hasMedia === true;
                return { kind, id, owner: record[owner], parent, created_at: createdAt, data: JSON.stringify(record) };
            });
            for (const [userId, isLiked] of Object.entries(entry.likes || {})) {
                if (isLiked === true && (kind === "posts" || kind === "projects")) await add("likes", `${kind}/${id}/${userId}`, () => ({ kind, record_id: checkId(id), user_id: checkId(userId) }));
            }
            if (kind === "questions") await addRecords("answers", entry.answers, id);
        }
    }

    const content = data.portalContent || {};
    for (const name of ["overviewTasks", "resources", "videoCourses", "events", "authorityArticles", "dashboardAnnouncement"]) {
        // Firebase could not keep an empty list, so an emptied one was stored as false.
        const value = content[name] === false ? [] : content[name];
        if (value) await add("content", name, () => ({ name, data: JSON.stringify(name === "dashboardAnnouncement" || Array.isArray(value) ? value : Object.values(value)), version: 1 }));
    }
    await addRecords("questions", content.askForgeQuestions);
    await addRecords("articles", content.studentArticles);
    await addRecords("posts", data.portalCommunity?.general);
    await addRecords("projects", data.portalProjects?.public);
    for (const [id, entry] of entries(data.portalCommunityMedia?.general)) await add("pictures", id, () => ({ post_id: checkId(id), data: checkPicture(entry.dataUrl) }));
    for (const [id, profile] of entries(data.studentProfiles)) {
        await add("profiles", id, () => ({ user_id: checkId(id), email: String(profile.email || "").slice(0, 255), data: JSON.stringify({ ...profile, assignments: Object.values(profile.assignments || {}).filter(Boolean), teacherTags: Object.values(profile.teacherTags || {}).filter(Boolean) }), version: 1 }));
    }
    for (const [id, entry] of entries(data.collaborationDirectory)) await add("team_open", id, () => ({ user_id: checkId(id), ...pick(OPEN_FIELDS, entry) }));
    for (const [to, senders] of entries(data.collaborationRequests)) {
        for (const [from, entry] of entries(senders)) {
            await add("team_requests", `${to}/${from}`, () => {
                const status = ["accepted", "declined"].includes(entry.status) ? entry.status : "pending";
                const details = { ...pick(TEAM_FIELDS, entry), fromUserEmail: String(entry.fromUserEmail || ""), note: String(entry.note || "").slice(0, 400), createdAt: String(entry.createdAt || "") };
                return { to_user: checkId(to), from_user: checkId(from), status, to_email: status === "accepted" ? String(entry.toUserEmail || "").slice(0, 255) : "", data: JSON.stringify(details) };
            });
        }
    }
    return counts;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    const { DB_HOST = "localhost", DB_PORT = "3306", DB_NAME, DB_USER, DB_PASSWORD } = process.env;
    const db = await openDatabase({ host: DB_HOST, port: Number(DB_PORT), database: DB_NAME, user: DB_USER, password: DB_PASSWORD });
    try {
        console.log(JSON.stringify(await importFirebase(db, JSON.parse(await fs.readFile(process.argv[2], "utf8"))), null, 2));
    } finally {
        await db.end();
    }
}
