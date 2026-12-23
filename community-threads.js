// The parts of the community that have to be right: what belongs together, and what may become HTML.
// Checked by scripts/check-text.mjs.
import { escapeHtml } from "./portal-data.js";

// Posts come newest first. Each thread is [post, ...replies from old to new], and the thread with the newest activity leads.
export function getThreads(posts) {
    const byId = new Map(posts.map((post) => [post.id, post]));
    const getRoot = (post) => {
        const seen = new Set();
        let root = post;
        while (byId.has(root.replyToPostId) && !seen.has(root.id)) {
            seen.add(root.id);
            root = byId.get(root.replyToPostId);
        }
        return root;
    };
    const threads = new Map();
    posts.forEach((post) => {
        const root = getRoot(post);
        if (!threads.has(root)) threads.set(root, []);
        if (post !== root) threads.get(root).unshift(post);
    });
    return [...threads].map(([root, replies]) => [root, ...replies]);
}

// Web links open and #tags search. Everything a member typed is escaped, so none of it can become HTML.
export function formatText(text) {
    return text.split(/(https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)])/g).map((part, index) => {
        const safe = escapeHtml(part);
        return index % 2
            ? `<a href="${safe}" target="_blank" rel="noopener noreferrer nofollow">${safe}</a>`
            : safe.replace(/(^|\s)#([a-z0-9][\w-]*)/gi, '$1<button type="button" class="tag" data-tag="$2">#$2</button>');
    }).join("");
}
