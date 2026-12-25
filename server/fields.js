// What each kind of record may hold. Anything else that is sent gets dropped.
export class HttpError extends Error {
    constructor(status, message, code) {
        super(message);
        this.status = status;
        this.code = code;
    }
}

const text = (max, isRequired = false) => (value, name) => {
    const result = typeof value === "string" ? value.trim() : "";
    if (isRequired && !result) throw new HttpError(400, `${name} is missing.`);
    if (result.length > max) throw new HttpError(400, `${name} is too long.`);
    return result;
};
const link = (value, name) => {
    const url = text(600)(value, name);
    if (url && !/^https?:\/\//i.test(url)) throw new HttpError(400, `${name} is not a web link.`);
    return url;
};
const picture = (value, name) => {
    const url = text(600)(value, name);
    if (url && !/^(https?:\/\/|images\/)/i.test(url)) throw new HttpError(400, `${name} is not a picture link.`);
    return url;
};
const list = (check) => (value, name) => (Array.isArray(value) ? value.slice(0, 20) : []).map((entry) => check(entry, name));

const AUTHOR = { authorName: text(80, true), authorAvatar: picture };
export const KINDS = {
    posts: { owner: "authorId", fields: { ...AUTHOR, text: text(2000), mediaLabel: text(120), replyToPostId: text(128), replyToAuthorId: text(128), replyToAuthorName: text(80), replyToText: text(2000) } },
    questions: { owner: "authorId", fields: { ...AUTHOR, title: text(140, true), description: text(5000) } },
    answers: { owner: "authorId", fields: { ...AUTHOR, text: text(5000, true) } },
    articles: { owner: "authorId", fields: { author: text(80, true), title: text(160, true), summary: text(600), supportNote: text(600), body: text(60000, true), avatar: picture, meta: text(80), topic: text(80), readTime: text(40) } },
    projects: { owner: "ownerId", fields: { ownerName: text(80, true), ownerAvatar: picture, title: text(140, true), summary: text(1000), category: text(60), status: text(60), badge: text(60), projectLink: link, collaboratorIds: list(text(128)), collaboratorNames: list(text(80)), collaboratorAvatars: list(picture) } }
};
export const TEAM_FIELDS = { fromUserName: text(80, true), fromUserAvatar: picture, toUserName: text(80, true), toUserAvatar: picture, lane: text(60), projectTitle: text(140) };
export const OPEN_FIELDS = { name: text(80, true), avatar: picture };

export function pick(fields, input) {
    if (!input || typeof input !== "object") throw new HttpError(400, "Nothing was sent.");
    return Object.fromEntries(Object.entries(fields).map(([name, check]) => [name, check(input[name], name)]));
}

// What a student must have told us before they may write: a name made of letters, and a class such as 9-B or 11 Science.
export const isRealName = (name) => /^\p{L}[\p{L}\p{M} .'-]{1,59}$/u.test(name || "");
export const isClass = (name) => /^(1[0-2]|[1-9])[ -]?[A-Za-z]{1,12}$/.test(name || "");

export function checkId(id) {
    if (typeof id !== "string" || !/^[\w-]{1,128}$/.test(id)) throw new HttpError(400, "That id is not valid.");
    return id;
}

export function checkPicture(dataUrl) {
    if (typeof dataUrl !== "string" || dataUrl.length > 500000 || !/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) {
        throw new HttpError(400, "That picture cannot be used.");
    }
    return dataUrl;
}

const REVIEW = ["status", "reviewStatus", "verifiedByTeacher", "awardedPoints", "teacherFeedback", "reviewedAt", "submissionUrl"];

// A student saves their own profile, but only a teacher decides about tags, fixed numbers and checked work.
// shortcut: depth and lesson counts are still added up in the browser, count them here if students start to cheat
export function protectProfile(next, saved, courseAssignmentIds) {
    const before = new Map((saved.assignments || []).map((item) => [item.id || item.title, item]));
    return {
        ...next,
        teacherTags: saved.teacherTags || [],
        teacherManagedStats: saved.teacherManagedStats || {},
        assignments: (Array.isArray(next.assignments) ? next.assignments : []).filter((item) => item && typeof item === "object").map((item) => {
            const old = before.get(item.id || item.title);
            if (old && REVIEW.every((name) => old[name] === item[name])) return item;
            if (item.source === "task" && !courseAssignmentIds.has(item.id)) return item;
            return { ...item, status: "submitted", reviewStatus: "submitted", verifiedByTeacher: false, awardedPoints: 0, teacherFeedback: "", reviewedAt: "" };
        })
    };
}
