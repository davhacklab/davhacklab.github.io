// Talks to our own server (server/api.js) and keeps what is on screen up to date.
import { auth } from "./firebase.js";

const CHECK_EVERY = 10000;

export async function api(method, path, body) {
    const user = auth.currentUser;
    if (!user) throw Object.assign(new Error("Please log in again."), { code: "dhive/401" });
    const response = await fetch(`/api/${path}`, {
        method,
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, ...(body !== undefined && { "Content-Type": "application/json" }) },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(20000)
    }).catch((error) => {
        throw Object.assign(new Error("The server did not answer."), { code: "dhive/offline", cause: error });
    });
    const reply = await response.json().catch(() => ({}));
    if (method !== "GET") checkForChanges(); // also after a refusal: then what is on screen is old
    if (["verify-email", "add-identity"].includes(reply.code)) {
        // Asks for what is missing right here, then sends the same thing again, so nobody loses what they wrote.
        const { confirmIdentity } = await import("./identity.js");
        if (await confirmIdentity(reply.code)) return api(method, path, body);
    }
    if (!response.ok) throw Object.assign(new Error(reply.error || "That did not work."), { code: `dhive/${response.status}`, status: response.status, notice: reply.code && reply.error });
    return reply;
}

// ---------- live updates ----------
// Every few seconds one small request asks what changed. Only that gets loaded again.
const watchers = new Set();
let known = null;
let timer = 0;
let checking = null;
let isCheckNeeded = false;

async function load(watcher) {
    const turn = watcher.turn = (watcher.turn || 0) + 1;
    try {
        const value = await api("GET", watcher.path);
        if (!watchers.has(watcher) || turn !== watcher.turn) return;
        if (watcher.hasFailed) {
            watcher.hasFailed = false;
            if (![...watchers].some(({ hasFailed }) => hasFailed)) window.dispatchEvent(new Event("dhive:load-recovered"));
        }
        const text = JSON.stringify(value);
        if (text === watcher.last) return;
        watcher.last = text;
        watcher.onData(value);
    } catch (error) {
        if (!watchers.has(watcher) || turn !== watcher.turn) return;
        const wasFailing = watcher.hasFailed;
        watcher.hasFailed = true; // tried again at the next check
        // What is already on screen stays there. Only an empty screen is worth a message.
        if (watcher.last === undefined && !wasFailing) watcher.onError(error);
    }
}

async function runCheck() {
    const { start, topics } = await api("GET", "changes");
    const before = known;
    known = { start, topics };
    watchers.forEach((watcher) => {
        const isNew = !before || before.start !== start || before.topics[watcher.topic] !== topics[watcher.topic];
        if (isNew || watcher.hasFailed) load(watcher);
    });
}

export function checkForChanges() {
    if (checking) {
        isCheckNeeded = true;
        return;
    }
    clearTimeout(timer);
    if (!watchers.size || !auth.currentUser) return;
    checking = runCheck().catch(() => {}).finally(() => {
        checking = null;
        if (isCheckNeeded) {
            isCheckNeeded = false;
            checkForChanges();
        } else if (!document.hidden) {
            timer = setTimeout(checkForChanges, CHECK_EVERY);
        }
    });
}

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkForChanges();
});
window.addEventListener("online", checkForChanges);

export function watch(topic, path, onData, onError = () => {}) {
    const watcher = { topic, path, onData, onError };
    watchers.add(watcher);
    load(watcher);
    if (watchers.size === 1) checkForChanges();
    return () => watchers.delete(watcher);
}
