// Run: node scripts/check-text.mjs
// Replies must stand under the post they answer, and nothing a member types may become HTML.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// The browser loads Firebase from a web address. Node only needs the names to exist.
globalThis.document = globalThis.window = new EventTarget();
registerHooks({
    resolve: (url, context, next) => (url.startsWith("https://www.gstatic.com/")
        ? { url: `data:text/javascript,${encodeURIComponent("const f=()=>({});export{" + ["initializeApp", "getApp", "getAuth"].map((name) => `f as ${name}`).join(",") + "};export const getApps=()=>[];")}`, shortCircuit: true }
        : next(url, context))
});
const { formatText, getThreads } = await import("../community-threads.js");
const { renderArticleBodyHtml } = await import("../article-format.js");

const show = (posts) => getThreads(posts.map(([id, replyToPostId = ""]) => ({ id, replyToPostId }))).map((thread) => thread.map(({ id }) => id).join(" "));
// Newest first, as the database gives them. "c" answers "a", "e" answers "c".
assert.deepEqual(show([["e", "c"], ["d"], ["c", "a"], ["b"], ["a"]]), ["a c e", "d", "b"]);
assert.deepEqual(show([["b", "gone"], ["a"]]), ["b", "a"], "a reply to a deleted post stands alone");
assert.equal(getThreads([{ id: "x", replyToPostId: "y" }, { id: "y", replyToPostId: "x" }]).flat().length, 2, "two posts that answer each other must not hang the page");
assert.deepEqual(show([]), []);
console.log("ok   replies stand under their post");

const attacks = ["<img src=x onerror=alert(1)>", 'https://x.com/"onmouseover="alert(1)', "javascript:alert(1)", "#tag<script>", "https://x.com/<script>"];
attacks.forEach((text) => {
    const html = formatText(text);
    const tags = html.match(/<[^>]*>/g) || [];
    tags.forEach((tag) => assert.match(tag, /^<(a href="https?:[^"]*" target="_blank" rel="noopener noreferrer nofollow"|\/a|button type="button" class="tag" data-tag="[\w-]+"|\/button)>$/, text));
});
assert.match(formatText("see https://x.com/a?b=1&c=2."), /<a href="https:\/\/x\.com\/a\?b=1&amp;c=2"[^>]*>[^<]*<\/a>\.$/);
assert.match(formatText("#html rocks"), /data-tag="html"/);
console.log("ok   typed text never becomes HTML");

// ---------- articles ----------
const article = renderArticleBodyHtml(`# शुरुआत
It's **bold** and [a & b](https://x.com/?a=1&b=2).

\`\`\`
# a comment, not a heading
if (a < b) run();
\`\`\`
- one
- <img src=x onerror=alert(1)>
> quoted`);
assert.equal(article, "<h2>शुरुआत</h2>"
    + "<p>It&#39;s <strong>bold</strong> and <a href=\"https://x.com/?a=1&amp;b=2\" target=\"_blank\" rel=\"noopener noreferrer\">a &amp; b</a>.</p>"
    + "<pre><code># a comment, not a heading\nif (a &lt; b) run();</code></pre>"
    + "<ul><li>one</li><li>&lt;img src=x onerror=alert(1)&gt;</li></ul>"
    + "<blockquote><p>quoted</p></blockquote>");
assert.doesNotMatch(renderArticleBodyHtml("[x](javascript:alert(1)) [y](https://x.com/\"onclick=\"alert(1))"), /javascript:[^<]*"|onclick="/);
console.log("ok   article text is formatted once and stays safe");
