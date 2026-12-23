import { api, watch } from "./api-client.js";
import { auth } from "./firebase.js";
import { DEFAULT_STUDENT_PROFILE } from "./app-defaults.js";

export * from "./app-defaults.js";
export { auth };

// Who may read or write what is decided on the server, in server/api.js.
const CONTENT_CACHE_PREFIX = "dhive.content:";
const PLACEHOLDER_NAMES = new Set(["HackLab Student", "HackLab Member", "DHIVE Member", "Student"]);

function cloneData(value) {
    if (typeof value === "undefined") return undefined;
    return JSON.parse(JSON.stringify(value));
}

export function createClientId() {
    return crypto.randomUUID();
}

function newestFirst(items = []) {
    return [...items].sort((left, right) => new Date(right.createdAt || 0) - new Date(left.createdAt || 0));
}

function watchData(topic, path, label, onData, onError) {
    return watch(topic, path, onData, (error) => {
        console.error(`Unable to load ${label}:`, error);
        onError?.(error);
        // Logging out also ends every connection. That is not a problem to report.
        if (auth.currentUser) window.dispatchEvent(new Event("dhive:load-failed"));
    });
}

export function getDisplayName(user, fallback = "DHIVE Member") {
    const name = String(user?.displayName || "").trim();
    if (name && !PLACEHOLDER_NAMES.has(name)) return name;
    if (!user?.email) return fallback;
    const prefix = user.email.split("@")[0];
    return prefix.charAt(0).toUpperCase() + prefix.slice(1);
}

let currentRole = { userId: "", promise: null };

function loadRole(user) {
    if (currentRole.userId !== user.uid) {
        const promise = api("GET", "me");
        currentRole = { userId: user.uid, promise };
        promise.catch(() => {
            currentRole = { userId: "", promise: null };
        });
    }
    return currentRole.promise;
}

export async function isListedTeacher(user) {
    return (await loadRole(user)).isListed;
}

export async function getUserRole(user) {
    return (await loadRole(user)).isTeacher ? "teacher" : "student";
}

// "portalContent/events" is content/events on the server
const getName = (path) => path.split("/")[1];

export async function loadContent(path, fallbackValue) {
    const { value } = await api("GET", `content/${getName(path)}`);
    return value ?? cloneData(fallbackValue);
}

// Lists are saved whole. The version makes sure nobody saves over a list they have not seen.
const versions = new Map();

export async function saveContent(path, value) {
    if (!versions.has(path)) throw new Error(`${path} has not loaded yet.`);
    try {
        const { version } = await api("PUT", `content/${getName(path)}`, { value, version: versions.get(path) });
        versions.set(path, version);
    } catch (error) {
        if (error.status === 409) error.notice = "Another teacher saved this list a moment ago. Wait a second, then save again.";
        throw error;
    }
}

export function watchContent(path, fallbackValue, callback) {
    const cacheKey = CONTENT_CACHE_PREFIX + path;
    try {
        const cached = JSON.parse(sessionStorage.getItem(cacheKey));
        if (cached) callback(cached);
    } catch (_) {}

    return watchData(path.replace("portalContent", "content"), `content/${getName(path)}`, path, ({ value, version }) => {
        versions.set(path, version);
        try {
            sessionStorage.setItem(cacheKey, JSON.stringify(value));
        } catch (_) {}
        callback(value ?? cloneData(fallbackValue));
    }, () => callback(cloneData(fallbackValue)));
}

// Questions, answers and articles are one record each, so two people saving at once cannot erase each other.
const RECORDS = { askForgeQuestions: "questions", studentArticles: "articles" };

function getKind(path) {
    const [, name, questionId] = path.split("/");
    return questionId ? { kind: "answers", questionId } : { kind: RECORDS[name] };
}

export function watchContentRecords(path, callback) {
    const { kind } = getKind(path);
    return watchData(kind, `records/${kind}`, path, callback, () => callback([]));
}

export function loadContentRecords(path) {
    return api("GET", `records/${getKind(path).kind}`);
}

export function saveContentRecord(path, record) {
    const { kind, questionId } = getKind(path);
    return api("POST", `records/${kind}`, { ...record, questionId });
}

export async function removeContentRecord(path, recordId) {
    await api("DELETE", `records/${getKind(path).kind}/${recordId}`);
}

// Links typed by members can hold "javascript:" addresses. Only normal web links and site pages pass.
export function safeUrl(value, fallback = "#") {
    const url = String(value || "").trim();
    if (!url) return fallback;
    try {
        return ["http:", "https:"].includes(new URL(url, "https://dhive.invalid/").protocol) ? url : fallback;
    } catch (_) {
        return fallback;
    }
}

export const CLUB_PICTURE = "images/dhive/waterline.webp";

// The picture a teacher chose. Older entries may name one of our former placeholders in images/ instead.
export function getOwnPicture(url) {
    const picture = safeUrl(url, "");
    return picture.startsWith("images/") ? "" : picture;
}

// The full address of what someone typed, "github.com/me" included. Empty if it is no web address.
export function normalizeWebUrl(value) {
    const text = value.trim();
    try {
        const url = new URL(/^[a-z]+:/i.test(text) && !/^[^/]+\.[^/]+:\d/.test(text) ? text : `https://${text}`);
        const host = url.hostname.replace(/^www\./, "");
        if (!/^https?:$/.test(url.protocol) || !host.includes(".") || host.endsWith(".")) return "";
        url.hash = "";
        return url.toString();
    } catch {
        return "";
    }
}

export function formatCompactDate(dateString) {
    if (!dateString) return "";
    const parsed = new Date(`${dateString}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return dateString;
    return parsed.toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric"
    });
}

export function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function parseCompactCount(value) {
    if (typeof value === "number" && Number.isFinite(value)) {
        return Math.max(0, Math.round(value));
    }

    const text = String(value || "").trim();
    if (!text) return 0;

    if (/k$/i.test(text)) {
        const numeric = Number.parseFloat(text.replace(/k$/i, ""));
        return Number.isFinite(numeric) ? Math.round(numeric * 1000) : 0;
    }

    const numeric = Number.parseInt(text.replace(/[^\d]/g, ""), 10);
    return Number.isFinite(numeric) ? numeric : 0;
}

export function formatCompactCount(value) {
    const numeric = parseCompactCount(value);

    if (numeric >= 1000) {
        const shortValue = numeric / 1000;
        const rounded = shortValue >= 10 ? shortValue.toFixed(1) : shortValue.toFixed(1);
        return `${rounded.replace(/\.0$/, "")}K`;
    }

    return String(numeric);
}

function countLikes(record = {}) {
    return Object.keys(record.likes || {}).length;
}

async function toggleLike(kind, id, isLiked) {
    await api(isLiked ? "PUT" : "DELETE", `records/${kind}/${id}/like`);
}

function normalizeProject(project = {}) {
    return {
        id: project.id || "",
        ownerId: project.ownerId || "",
        ownerName: project.ownerName || "DHIVE Member",
        ownerAvatar: project.ownerAvatar || "images/avatar.png",
        collaboratorIds: Array.isArray(project.collaboratorIds) ? project.collaboratorIds.filter(Boolean) : [],
        collaboratorNames: Array.isArray(project.collaboratorNames) ? project.collaboratorNames.filter(Boolean) : [],
        collaboratorAvatars: Array.isArray(project.collaboratorAvatars) ? project.collaboratorAvatars : [],
        title: project.title || "Untitled project",
        summary: project.summary || "",
        category: project.category || "Student Build",
        status: project.status || "New",
        badge: project.badge || "",
        projectLink: safeUrl(project.projectLink, ""),
        likes: project.likes || {},
        likesCount: countLikes(project),
        isFeatured: Boolean(project.isFeatured),
        createdAt: project.createdAt || ""
    };
}

export function watchProjects(callback, onError) {
    return watchData("projects", "records/projects", "projects", (list) => {
        const projects = list.map(normalizeProject);
        callback(newestFirst(projects).sort((left, right) => (
            Number(right.isFeatured) - Number(left.isFeatured) || right.likesCount - left.likesCount
        )));
    }, onError);
}

export async function createProject(payload = {}) {
    return normalizeProject(await api("POST", "records/projects", normalizeProject({ ...payload, id: createClientId() })));
}

export function likeProject(projectId, isLiked) {
    return toggleLike("projects", projectId, isLiked);
}

export function deleteProject(projectId) {
    return api("DELETE", `records/projects/${projectId}`);
}

function normalizeCommunityPost(post = {}) {
    return {
        id: post.id || "",
        authorId: post.authorId || "",
        authorName: post.authorName || "DHIVE Member",
        authorRole: post.authorRole === "teacher" ? "teacher" : "student",
        authorAvatar: post.authorAvatar || "images/avatar.png",
        text: post.text || "",
        mediaLabel: post.mediaLabel || "",
        hasMedia: Boolean(post.hasMedia),
        replyToPostId: post.replyToPostId || "",
        replyToAuthorId: post.replyToAuthorId || "",
        replyToAuthorName: post.replyToAuthorName || "",
        replyToText: post.replyToText || "",
        likes: post.likes || {},
        likeCount: countLikes(post),
        createdAt: post.createdAt || ""
    };
}

// shortcut: shows the newest 50 posts only, add a "load older" button when the feed outgrows that.
export function watchCommunityPosts(callback, { onError } = {}) {
    return watchData("posts", "records/posts", "community posts", (posts) => callback(newestFirst(posts.map(normalizeCommunityPost))), onError);
}

// Pictures sit outside the feed, so opening the feed does not download every picture in it.
export async function loadCommunityMedia(postId) {
    const { dataUrl } = await api("GET", `pictures/${postId}`);
    return dataUrl.startsWith("data:image/") ? dataUrl : "";
}

export async function createCommunityPost({ mediaDataUrl = "", ...payload } = {}) {
    const post = normalizeCommunityPost({ ...payload, id: createClientId() });
    return normalizeCommunityPost(await api("POST", "records/posts", { ...post, mediaDataUrl }));
}

export function updateCommunityPost(postId, text) {
    return api("PATCH", `records/posts/${postId}`, { text });
}

export function deleteCommunityPost(post) {
    return api("DELETE", `records/posts/${post.id}`);
}

export function likeCommunityPost(postId, isLiked) {
    return toggleLike("posts", postId, isLiked);
}

export function normalizeStudentProfile(profile) {
    const base = cloneData(DEFAULT_STUDENT_PROFILE);
    const saved = cloneData(profile || {});
    return {
        ...base,
        ...saved,
        stats: { ...base.stats, ...(saved.stats || {}) },
        progress: Array.isArray(saved.progress) ? saved.progress : [],
        assignments: Object.values(saved.assignments || {}).filter(Boolean),
        teacherTags: Object.values(saved.teacherTags || {}).filter(Boolean),
        courseProgress: saved.courseProgress || {}
    };
}

export function watchStudentProfile(userId, callback) {
    return watchData(`profile/${userId}`, `profiles/${userId}`, "your profile", ({ value }) => {
        callback(normalizeStudentProfile(value));
    });
}

// The only way to change a profile. `change` gets the newest saved copy, so a student and a teacher
// saving at the same time keep each other's work. It can run more than once, so keep it free of side effects.
export async function updateStudentProfile(userId, change) {
    if (!userId) throw new Error("A user ID is required to save a profile.");
    for (let attempt = 1; ; attempt += 1) {
        const { value, version } = await api("GET", `profiles/${userId}`);
        const current = normalizeStudentProfile(value);
        const next = change(cloneData(current));
        if (version && JSON.stringify(next) === JSON.stringify(current)) return current;
        try {
            const saved = await api("PUT", `profiles/${userId}`, { value: next, version });
            return normalizeStudentProfile(saved.value);
        } catch (error) {
            if (error.status !== 409 || attempt === 5) throw error;
        }
    }
}

// Fills in a missing name or email and keeps everything else.
export function ensureStudentProfile(user, name = "") {
    return updateStudentProfile(user.uid, (profile) => ({
        ...profile,
        displayName: PLACEHOLDER_NAMES.has(profile.displayName) ? (name || getDisplayName(user, "Student")) : profile.displayName,
        email: profile.email || user.email || ""
    }));
}

// Every student for the teachers, and again whenever one of them does something.
// shortcut: reads all profiles at once, load them in parts when the club has more than a few hundred students
export function watchStudents(callback, onError) {
    return watchData("profiles", "profiles", "the students", (students) => {
        callback(students.map(({ userId, profile }) => ({ userId, profile: normalizeStudentProfile(profile) })));
    }, onError);
}
