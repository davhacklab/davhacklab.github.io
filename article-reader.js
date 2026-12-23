import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import {
    CONTENT_PATHS,
    DEFAULT_AUTHORITY_ARTICLES,
    auth,
    escapeHtml,
    loadContent,
    loadContentRecords,
    safeUrl
} from "./portal-data.js";
import { normalizeArticles, renderArticleBodyHtml } from "./article-format.js";
import { guardStudentPortal } from "./account-access.js";

const $ = (id) => document.getElementById(id);

function showProblem(title, text) {
    $("articleTitle").textContent = title;
    $("articleSummary").textContent = text;
}

function renderArticle(article, articles) {
    document.title = `${article.title} - DHIVE`;
    $("articleTitle").textContent = article.title;
    $("articleSummary").textContent = article.summary;
    const date = article.createdAt && new Date(article.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    $("articleByline").innerHTML = `
        <img class="face" src="${escapeHtml(safeUrl(article.avatar, "images/avatar.png"))}" alt="" width="28" height="28" />
        <span>${escapeHtml(article.author)}</span>
        <span class="note">${escapeHtml([article.topic, article.readTime, date].filter(Boolean).join(" · "))}</span>`;

    const text = $("articleText");
    text.innerHTML = renderArticleBodyHtml(article.body);
    const headings = [...text.querySelectorAll("h2, h3")];
    headings.forEach((heading, index) => { heading.id = `section-${index + 1}`; });
    if (article.supportNote) {
        text.insertAdjacentHTML("beforeend", `<section class="takeaway"><h2>Worth remembering</h2><p>${escapeHtml(article.supportNote)}</p></section>`);
    }

    const more = articles.filter((other) => other.id !== article.id && (other.topic === article.topic || other.role === article.role)).slice(0, 4);
    $("articleSide").innerHTML = (headings.length > 1 ? `
        <section class="outline">
            <h2>In this article</h2>
            <ul>${headings.map((heading) => `<li${heading.tagName === "H3" ? ' class="is-sub"' : ""}><a href="#${heading.id}">${escapeHtml(heading.textContent)}</a></li>`).join("")}</ul>
        </section>` : "") + (more.length ? `
        <section class="more">
            <h2>More to read</h2>
            <ul class="rows">${more.map((other) => `<li><a href="article-reader.html?id=${encodeURIComponent(other.id)}">${escapeHtml(other.title)}<span class="note">${escapeHtml([other.author, other.readTime].filter(Boolean).join(" · "))}</span></a></li>`).join("")}</ul>
        </section>` : "");
}

onAuthStateChanged(auth, async (user) => {
    if (!(await guardStudentPortal(user))) return;
    try {
        const [mentors, students] = await Promise.all([
            loadContent(CONTENT_PATHS.authorityArticles, DEFAULT_AUTHORITY_ARTICLES),
            loadContentRecords(CONTENT_PATHS.studentArticles)
        ]);
        const articles = [...normalizeArticles(mentors, "authority"), ...normalizeArticles(students, "student")];
        const id = new URLSearchParams(window.location.search).get("id");
        const article = articles.find((item) => item.id === id);
        if (article) renderArticle(article, articles);
        else showProblem("This article is gone", "The writer may have deleted it. There is more to read in the list.");
    } catch (error) {
        console.error("Unable to load the article:", error);
        showProblem("We could not load this article", "Check your internet and reload the page.");
    }
});
