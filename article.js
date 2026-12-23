import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import {
    CONTENT_PATHS,
    DEFAULT_AUTHORITY_ARTICLES,
    auth,
    createClientId,
    escapeHtml,
    getDisplayName,
    removeContentRecord,
    saveContentRecord,
    watchContent,
    watchContentRecords
} from "./portal-data.js";
import { deleteAfterAsking, getFace, getIcon, guardStudentPortal, readStorage, saveWindow, setHtml, showProblem, writeStorage } from "./account-access.js";
import { applyMarkdownFormat, getReadTime, normalizeArticles } from "./article-format.js";

const $ = (id) => document.getElementById(id);
const SAVED_KEY = "hacklab.article.saved";
const VIEWS = [["all", "All"], ["mentors", "From mentors"], ["students", "From students"], ["mine", "Yours"], ["saved", "Saved"]];
const form = $("articleForm");
const fields = form.elements;
const saved = new Set([readStorage(SAVED_KEY)].flat().filter((id) => typeof id === "string"));

let me = null;
let mentorArticles = [];
let studentArticles = [];
let view = "all";

function getDraftKey() {
    return `hacklab.article.draft.${me.uid}`;
}

// ---------- the list ----------
function getShown() {
    const query = $("articleSearch").value.trim().toLowerCase();
    return [...mentorArticles, ...studentArticles].filter((article) => {
        const isInView = view === "all"
            || (view === "mentors" && article.role === "authority")
            || (view === "students" && article.role === "student")
            || (view === "mine" && article.authorId === me.uid)
            || (view === "saved" && saved.has(article.id));
        return isInView && [article.title, article.summary, article.supportNote, article.body, article.author, article.topic].join(" ").toLowerCase().includes(query);
    });
}

function getEmptyText() {
    if ($("articleSearch").value.trim()) return ["No article matches your search", "Try a shorter word."];
    if (view === "mine") return ["You have not written anything yet", "Fixed a hard bug? Write it down for the next student."];
    if (view === "saved") return ["Nothing saved yet", "Press the bookmark beside an article to find it here again."];
    return ["No articles yet", "Be the first to write one."];
}

function renderArticle(article, isLead) {
    const id = escapeHtml(article.id);
    const title = escapeHtml(article.title);
    const link = `href="article-reader.html?id=${encodeURIComponent(article.id)}"`;
    const date = article.createdAt && new Date(article.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    return `
        <li${isLead ? ' class="lead"' : ""}>
            <div>
                <h2><a id="title-${id}" ${link}>${title}</a></h2>
                <div class="makers">
                    ${getFace(article.avatar, 28)}
                    <span>${escapeHtml(article.author)}</span>
                    <span class="note">${escapeHtml([article.topic, article.readTime, date].filter(Boolean).join(" · "))}</span>
                </div>
            </div>
            <p>${escapeHtml(article.summary)}</p>
            <div class="work-actions">
                <button type="button" class="btn btn-ghost btn-icon" id="save-${id}" data-action="save" data-id="${id}" aria-pressed="${saved.has(article.id)}" aria-label="Save ${title}">${getIcon("bookmark")}</button>
                ${article.authorId === me.uid ? `<button type="button" class="btn btn-ghost" id="delete-${id}" data-action="delete" data-id="${id}">Delete</button>` : ""}
                <a class="btn" id="read-${id}" ${link} aria-label="Read ${title}">Read${getIcon("right")}</a>
            </div>
        </li>`;
}

function render() {
    if (!me) return;
    setHtml($("articleTabs"), VIEWS.map(([id, label]) => `
        <button type="button" id="view-${id}" data-view="${id}" aria-pressed="${view === id}"${view === id ? ' class="active"' : ""}>${label}</button>`).join(""));
    const [title, text] = getEmptyText();
    const hasLead = view === "all" && !$("articleSearch").value.trim();
    setHtml($("articleList"), getShown().map((article, index) => renderArticle(article, hasLead && index === 0)).join("")
        || `<li class="empty"><strong>${title}</strong>${text}</li>`);
}

function toggleSaved({ id }) {
    if (!saved.delete(id)) saved.add(id);
    writeStorage(SAVED_KEY, [...saved]);
    render();
}

function removeArticle({ id, title }) {
    deleteAfterAsking(`Delete “${title}”?`, () => removeContentRecord(CONTENT_PATHS.studentArticles, id));
}

// ---------- writing ----------
function saveDraft() {
    writeStorage(getDraftKey(), {
        title: fields.title.value,
        summary: fields.summary.value,
        body: fields.body.value,
        takeaway: fields.takeaway.value,
        selectedTopic: fields.topic.value
    });
}

function restoreDraft() {
    const draft = readStorage(getDraftKey());
    ["title", "summary", "body", "takeaway"].forEach((name) => { fields[name].value = draft[name] || ""; });
    fields.topic.value = draft.selectedTopic || "Build Log";
}

function publishArticle(event) {
    event.preventDefault();
    const [title, summary, body, supportNote] = ["title", "summary", "body", "takeaway"].map((name) => fields[name].value.trim());
    const problem = !title ? ["title", "Give your article a title."]
        : !summary ? ["summary", "Write one or two opening sentences."]
            : !body ? ["body", "The article itself is still empty."] : null;
    if (problem) {
        showProblem(form, ...problem);
        return;
    }
    saveWindow(form, async () => {
        await saveContentRecord(CONTENT_PATHS.studentArticles, {
            id: createClientId(),
            role: "student",
            title,
            summary,
            supportNote,
            body,
            author: me.name,
            authorId: me.uid,
            meta: "Student",
            topic: fields.topic.value,
            readTime: getReadTime(body),
            avatar: me.avatar,
            createdAt: new Date().toISOString()
        });
        writeStorage(getDraftKey(), {});
        restoreDraft();
        view = "mine";
        $("articleSearch").value = "";
        render();
    }, "Your article is live. Everyone can read it now.");
}

// ---------- page ----------
$("articleTabs").addEventListener("click", (event) => {
    const button = event.target.closest("[data-view]");
    if (!button) return;
    view = button.dataset.view;
    render();
});
$("articleSearch").addEventListener("input", render);
$("articleList").addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    const article = button && [...mentorArticles, ...studentArticles].find(({ id }) => id === button.dataset.id);
    if (article) (button.dataset.action === "save" ? toggleSaved : removeArticle)(article);
});
$("writeArticle").addEventListener("click", () => {
    if (!me) return;
    $("articleMessage").textContent = "";
    $("articleDialog").showModal();
});
$("formatBar").addEventListener("click", (event) => {
    const button = event.target.closest("[data-format]");
    if (button) applyMarkdownFormat(fields.body, button.dataset.format);
});
form.addEventListener("input", saveDraft);
form.addEventListener("submit", publishArticle);

onAuthStateChanged(auth, async (user) => {
    if (!(await guardStudentPortal(user)) || me) return;
    me = { uid: user.uid, name: getDisplayName(user, "Student"), avatar: user.photoURL || "images/avatar.png" };
    restoreDraft();
    watchContent(CONTENT_PATHS.authorityArticles, DEFAULT_AUTHORITY_ARTICLES, (articles) => {
        mentorArticles = normalizeArticles(articles, "authority");
        render();
    });
    watchContentRecords(CONTENT_PATHS.studentArticles, (articles) => {
        studentArticles = normalizeArticles(articles, "student");
        render();
    });
});
