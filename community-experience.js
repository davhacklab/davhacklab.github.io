// The community: posts with their replies, and AskForge, where doubts get answers.
// The student page and the teacher page both mount this same view.
import {
    CONTENT_PATHS,
    createClientId,
    createCommunityPost,
    deleteCommunityPost,
    escapeHtml,
    formatCompactCount,
    getDisplayName,
    likeCommunityPost,
    loadCommunityMedia,
    removeContentRecord,
    safeUrl,
    saveContentRecord,
    updateCommunityPost,
    watchCommunityPosts,
    watchContentRecords
} from "./portal-data.js";
import { deleteAfterAsking, getFace, getIcon, setHtml, setRows, showToast, whileBusy } from "./account-access.js";
import { formatText, getThreads } from "./community-threads.js";

const MAX_PICTURE_EDGE = 1080;
const MAX_PICTURE_LENGTH = 450000; // characters of the data URL

const MARKUP = `
    <div class="toolbar">
        <div class="tabs">
            <button type="button" data-view="general">General</button>
            <button type="button" data-view="askforge">AskForge</button>
            <button type="button" data-view="you" class="only-small">For you</button>
        </div>
        <label class="search-field">${getIcon("search")}<input type="search" data-search placeholder="Search posts and questions…" aria-label="Search posts and questions" autocomplete="off" /></label>
    </div>

    <div class="split">
        <div class="stream">
            <section data-panel="general" aria-label="Posts">
                <form class="card composer" data-form="post">
                    <img class="face" data-own-face src="images/avatar.png" alt="" width="44" height="44" />
                    <div>
                        <textarea name="text" rows="1" maxlength="2000" placeholder="Share something with the club…" aria-label="Write a post"></textarea>
                        <figure class="attachment" data-attachment hidden>
                            <img alt="" />
                            <button type="button" class="btn btn-icon" data-action="remove-picture" aria-label="Remove the picture">${getIcon("close")}</button>
                        </figure>
                        <div class="composer-actions">
                            <label class="btn btn-ghost"><input type="file" name="picture" accept="image/*" class="sr-only" />${getIcon("image")}Add a picture</label>
                            <button type="submit" class="btn btn-primary">Post</button>
                        </div>
                    </div>
                </form>
                <ul class="rows threads" data-list="threads"></ul>
            </section>

            <section data-panel="askforge" aria-label="Questions" hidden>
                <form class="card composer" data-form="question">
                    <img class="face" data-own-face src="images/avatar.png" alt="" width="44" height="44" />
                    <div>
                        <input type="text" name="title" maxlength="140" placeholder="What are you stuck on?" aria-label="Your question" autocomplete="off" />
                        <textarea name="description" rows="2" maxlength="5000" placeholder="What did you try, and what happened instead? You can paste the error here…" aria-label="Details"></textarea>
                        <div class="composer-actions"><button type="submit" class="btn btn-primary">Ask the club</button></div>
                    </div>
                </form>
                <div class="list-head">
                    <h2 data-count></h2>
                    <label><input type="checkbox" data-unanswered /> Only without an answer</label>
                </div>
                <ul class="rows questions" data-list="questions"></ul>
            </section>

            <section data-panel="question" aria-label="Question" hidden>
                <button type="button" class="btn btn-ghost back" data-action="back">${getIcon("left")}All questions</button>
                <div data-asked></div>
                <ul class="rows answers" data-list="answers"></ul>
                <form class="card composer" data-form="answer">
                    <img class="face" data-own-face src="images/avatar.png" alt="" width="44" height="44" />
                    <div>
                        <textarea name="text" rows="3" maxlength="5000" placeholder="Know what is wrong? Explain it step by step…" aria-label="Your answer"></textarea>
                        <div class="composer-actions"><button type="submit" class="btn btn-primary">Post answer</button></div>
                    </div>
                </form>
            </section>
        </div>

        <aside class="side">
            <section aria-label="For you">
                <h2>For you</h2>
                <ul class="rows for-you" data-list="for-you"></ul>
            </section>
            <section data-tags-section hidden>
                <h2>Popular tags</h2>
                <div class="tags-list" data-tags></div>
            </section>
            <section data-popular-section hidden>
                <h2>Popular questions</h2>
                <ul class="rows popular" data-list="popular"></ul>
            </section>
        </aside>
    </div>`;

// ---------- text ----------
function formatRelativeTime(value) {
    const time = new Date(value).getTime();
    if (!Number.isFinite(time)) return "just now";
    const minutes = Math.max(0, Math.round((Date.now() - time) / 60000));
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes} min ago`;
    if (minutes < 1440) return `${Math.round(minutes / 60)} h ago`;
    const days = Math.round(minutes / 1440);
    if (days < 30) return days === 1 ? "yesterday" : `${days} days ago`;
    return new Date(time).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function shorten(text, length) {
    const line = String(text || "").replace(/\s+/g, " ").trim();
    return line.length > length ? `${line.slice(0, length).replace(/\s+\S*$/, "")}…` : line;
}

function countWords(count, word) {
    return `${formatCompactCount(count)} ${word}${count === 1 ? "" : "s"}`;
}

function renderByline({ authorName, authorRole, createdAt }) {
    const date = new Date(createdAt);
    const full = Number.isFinite(date.getTime()) ? date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "";
    return `<strong>${escapeHtml(authorName)}</strong>${authorRole === "teacher" ? '<span class="role">Teacher</span>' : ""}<time datetime="${escapeHtml(createdAt)}" title="${full}">${formatRelativeTime(createdAt)}</time>`;
}

function renderEmpty(title, text) {
    return [["empty", `<div class="empty"><strong>${title}</strong>${text}</div>`]];
}

// ---------- pictures ----------
async function shrinkPicture(file) {
    const picture = await createImageBitmap(file);
    const longest = Math.max(picture.width, picture.height, 1);
    for (const edge of [MAX_PICTURE_EDGE, 820, 620, 420]) {
        const scale = Math.min(1, edge / longest);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(picture.width * scale));
        canvas.height = Math.max(1, Math.round(picture.height * scale));
        canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.82, 0.7, 0.58]) {
            const dataUrl = canvas.toDataURL("image/jpeg", quality);
            if (dataUrl.length <= MAX_PICTURE_LENGTH) return dataUrl;
        }
    }
    throw new Error("This picture is still too large after shrinking it.");
}

// ---------- records ----------
function normalizeEntry(entry) {
    return {
        id: entry.id || "",
        authorId: entry.authorId || "",
        authorName: entry.authorName || "DHIVE Member",
        authorRole: entry.authorRole === "teacher" ? "teacher" : "student",
        authorAvatar: entry.authorAvatar || "images/avatar.png",
        text: String(entry.text || "").trim(),
        createdAt: entry.createdAt || ""
    };
}

function normalizeQuestion(question) {
    return {
        ...normalizeEntry(question),
        title: String(question.title || "").trim() || "Untitled question",
        description: String(question.description || "").trim(),
        answers: Object.values(question.answers || {}).filter(Boolean).map(normalizeEntry)
            // A teacher's answer comes first, then the newest.
            .sort((left, right) => (right.authorRole === "teacher") - (left.authorRole === "teacher") || right.createdAt.localeCompare(left.createdAt))
    };
}

export function mountCommunityExperience({ root, user, role = "student", useHash = false }) {
    root.classList.add("community");
    root.innerHTML = MARKUP;
    const find = (selector) => root.querySelector(selector);
    const list = (name) => find(`[data-list="${name}"]`);
    const forms = Object.fromEntries([...root.querySelectorAll("[data-form]")].map((form) => [form.dataset.form, form]));
    const search = find("[data-search]");
    root.querySelectorAll("[data-own-face]").forEach((face) => { face.src = safeUrl(user.photoURL, "images/avatar.png"); });

    let posts = null;
    let questions = null;
    let hasFailed = false;
    let view = "general";
    let questionId = "";
    let picture = null; // { label, dataUrl }
    let slipFor = null; // { kind: "reply" | "edit", post }
    const answerDrafts = new Map();

    // One small form that moves to the post being answered or changed. It lives outside the rendered rows,
    // so new posts arriving meanwhile never wipe what someone is typing.
    const slip = document.createElement("form");
    slip.className = "card composer slip";
    slip.innerHTML = `
        <div>
            <textarea name="text" rows="1" maxlength="2000"></textarea>
            <div class="composer-actions">
                <button type="button" class="btn btn-ghost" data-action="close-slip">Cancel</button>
                <button type="submit" class="btn btn-primary"></button>
            </div>
        </div>`;

    function getQuery() {
        return search.value.trim().toLowerCase();
    }

    function matches(texts) {
        return texts.join(" ").toLowerCase().includes(getQuery());
    }

    // Teachers can remove anything. The database rules check the same thing.
    function canDelete(entry) {
        return entry.authorId === user.uid || role === "teacher";
    }

    function getAuthor() {
        return {
            authorId: user.uid,
            authorName: getDisplayName(user, role === "teacher" ? "DHIVE Teacher" : "DHIVE Member").slice(0, 80),
            authorRole: role,
            authorAvatar: user.photoURL || "images/avatar.png"
        };
    }

    function getQuestion() {
        return (questions || []).find(({ id }) => id === questionId);
    }

    // ---------- posts ----------
    const pictures = new Map();
    const pictureWatcher = new IntersectionObserver((entries) => {
        entries.filter((entry) => entry.isIntersecting).forEach(({ target }) => {
            pictureWatcher.unobserve(target);
            showPicture(target);
        });
    }, { rootMargin: "300px" });

    function showPicture(image) {
        const postId = image.dataset.picture;
        if (!pictures.has(postId)) pictures.set(postId, loadCommunityMedia(postId));
        pictures.get(postId).then((dataUrl) => {
            if (dataUrl) image.src = dataUrl;
            else image.closest("figure").remove();
        }).catch((error) => {
            console.error("Unable to load a picture:", error);
            pictures.delete(postId);
        });
    }

    function renderPost(post, thread) {
        const id = escapeHtml(post.id);
        const isLiked = Boolean(post.likes[user.uid]);
        const isReply = post !== thread[0];
        const parentIsHere = thread.some((entry) => entry.id === post.replyToPostId);
        // The first post of a thread is obvious. Anything else that was answered is named.
        const quote = !post.replyToPostId || post.replyToPostId === thread[0].id ? ""
            : parentIsHere ? `<p class="quote">To ${escapeHtml(post.replyToAuthorName)}</p>`
                : `<p class="quote">Answers ${escapeHtml(post.replyToAuthorName || "a deleted post")}${post.replyToText ? `: “${escapeHtml(post.replyToText)}”` : ""}</p>`;
        const isEditing = slipFor?.kind === "edit" && slipFor.post.id === post.id;
        return `
            <article class="post${isReply ? " is-reply" : ""}" id="post-${id}">
                ${getFace(post.authorAvatar, isReply ? 32 : 44)}
                <div>
                    <header>${renderByline(post)}</header>
                    ${quote}
                    ${isEditing ? "<div data-slip></div>" : post.text ? `<p class="text">${formatText(post.text)}</p>` : ""}
                    ${post.hasMedia ? `<figure><img data-picture="${id}" alt="Picture by ${escapeHtml(post.authorName)}" /></figure>` : ""}
                    <div class="post-actions">
                        <button type="button" class="btn btn-ghost" id="like-${id}" data-action="like" data-id="${id}" aria-pressed="${isLiked}" aria-label="Like, ${post.likeCount} so far">${getIcon("heart")}${post.likeCount ? formatCompactCount(post.likeCount) : ""}</button>
                        <button type="button" class="btn btn-ghost" id="reply-${id}" data-action="reply" data-id="${id}">${getIcon("reply")}Reply</button>
                        ${post.authorId === user.uid ? `<button type="button" class="btn btn-ghost" id="edit-${id}" data-action="edit" data-id="${id}">Edit</button>` : ""}
                        ${canDelete(post) ? `<button type="button" class="btn btn-ghost" id="delete-${id}" data-action="delete" data-id="${id}">Delete</button>` : ""}
                    </div>
                </div>
            </article>`;
    }

    function renderThreads() {
        const isTyping = slip.contains(document.activeElement);
        const threads = getThreads(posts || []).filter((thread) => thread.some((post) => matches([post.authorName, post.text, post.mediaLabel])));
        const rows = threads.map((thread) => {
            const isAnswering = slipFor?.kind === "reply" && thread.some(({ id }) => id === slipFor.post.id);
            return [thread[0].id, thread.map((post) => renderPost(post, thread)).join("") + (isAnswering ? "<div data-slip></div>" : "")];
        });
        setRows(list("threads"), rows.length ? rows
            : hasFailed ? renderEmpty("We could not load the posts", "Check your internet and reload the page.")
                : !posts ? renderEmpty("Loading posts…", "")
                    : getQuery() ? renderEmpty("No post matches your search", "Try a shorter word.")
                        : renderEmpty("No posts yet", "Be the first to share something with the club."));

        const place = find("[data-slip]");
        if (place && slip.parentElement !== place) place.append(slip);
        if (place && isTyping) slip.elements.text.focus({ preventScroll: true });
        root.querySelectorAll("[data-picture]:not([src])").forEach((image) => {
            if (pictures.has(image.dataset.picture)) showPicture(image);
            else pictureWatcher.observe(image);
        });
    }

    function openSlip(kind, post) {
        slipFor = { kind, post };
        slip.elements.text.value = kind === "edit" ? post.text : "";
        slip.elements.text.placeholder = kind === "edit" ? "" : `Reply to ${post.authorName}…`;
        slip.elements.text.setAttribute("aria-label", kind === "edit" ? "Change your post" : `Reply to ${post.authorName}`);
        slip.querySelector('[type="submit"]').textContent = kind === "edit" ? "Save" : "Reply";
        renderThreads();
        slip.elements.text.focus();
    }

    function closeSlip() {
        const { kind, post } = slipFor;
        slipFor = null;
        slip.remove();
        renderThreads();
        document.getElementById(`${kind}-${post.id}`)?.focus({ preventScroll: true });
    }

    function showPost(postId) {
        search.value = "";
        setView("general");
        renderThreads();
        const post = document.getElementById(`post-${postId}`);
        post?.scrollIntoView({ block: "center" });
        post?.animate([{ backgroundColor: "rgba(16, 66, 104, 0.7)" }, { backgroundColor: "transparent" }], 1800);
    }

    // ---------- questions ----------
    function renderQuestions() {
        const all = [...(questions || [])].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
        const onlyOpen = find("[data-unanswered]").checked;
        const shown = all.filter((question) => (!onlyOpen || !question.answers.length) && matches([question.authorName, question.title, question.description]));
        find("[data-count]").textContent = questions ? countWords(all.length, "question") : "Questions";
        setRows(list("questions"), shown.length ? shown.map((question) => {
            const count = question.answers.length;
            const link = `href="#question-${escapeHtml(question.id)}" data-question="${escapeHtml(question.id)}"`;
            return [question.id, `
                <p class="count"><b>${formatCompactCount(count)}</b>${count === 1 ? "answer" : "answers"}</p>
                <div>
                    <h3><a ${link}>${escapeHtml(question.title)}</a></h3>
                    ${question.description ? `<p class="excerpt">${escapeHtml(shorten(question.description, 220))}</p>` : ""}
                    <p class="byline">${renderByline(question)}</p>
                </div>
                <a class="btn" ${link} aria-label="${count ? "See the answers" : "Help"}: ${escapeHtml(question.title)}">${count ? "See answers" : "Help"}</a>`];
        }) : !questions ? renderEmpty("Loading questions…", "")
            : getQuery() ? renderEmpty("No question matches your search", "Try a shorter word, or ask it yourself.")
                : onlyOpen && all.length ? renderEmpty("Every question has an answer", "Nice. Nobody is stuck right now.")
                    : renderEmpty("No questions yet", "Stuck on something? Ask the first one."));
    }

    function renderQuestion() {
        const question = getQuestion();
        if (!question) return;
        const { answers } = question;
        setHtml(find("[data-asked]"), `
            <article class="asked">
                <h2 tabindex="-1">${escapeHtml(question.title)}</h2>
                <div class="byline">${getFace(question.authorAvatar, 28)}${renderByline(question)}</div>
                ${question.description ? `<p class="text">${formatText(question.description)}</p>` : ""}
                ${canDelete(question) ? '<div class="post-actions"><button type="button" class="btn btn-ghost" id="delete-question" data-action="delete-question">Delete question</button></div>' : ""}
            </article>
            <h3>${answers.length ? countWords(answers.length, "answer") : "No answer yet"}</h3>`);
        setRows(list("answers"), answers.map((answer) => [answer.id, `
            <article class="post">
                ${getFace(answer.authorAvatar, 44)}
                <div>
                    <header>${renderByline(answer)}</header>
                    <p class="text">${formatText(answer.text)}</p>
                    ${canDelete(answer) ? `<div class="post-actions"><button type="button" class="btn btn-ghost" id="delete-${escapeHtml(answer.id)}" data-action="delete-answer" data-id="${escapeHtml(answer.id)}">Delete</button></div>` : ""}
                </div>
            </article>`]));
    }

    function openQuestion(id) {
        if (questionId) answerDrafts.set(questionId, forms.answer.elements.text.value);
        questionId = id;
        forms.answer.elements.text.value = answerDrafts.get(id) || "";
        renderQuestion();
        setView("question");
        if (root.getBoundingClientRect().top < 0) root.scrollIntoView();
        find(".asked h2").focus({ preventScroll: true });
    }

    // ---------- the right side ----------
    function getNews() {
        const replies = (posts || []).filter((post) => post.replyToAuthorId === user.uid && post.authorId !== user.uid).map((post) => ({
            icon: "reply", time: post.createdAt, title: `${post.authorName} replied to you`, text: post.text || post.mediaLabel, post: post.id
        }));
        const likes = (posts || []).filter((post) => post.authorId === user.uid && post.likeCount).map((post) => ({
            icon: "heart", time: post.createdAt, title: `Your post has ${countWords(post.likeCount, "like")}`, text: post.text || "Your picture", post: post.id
        }));
        const answers = (questions || []).filter((question) => question.authorId === user.uid).flatMap((question) => question.answers
            .filter((answer) => answer.authorId !== user.uid)
            .map((answer) => ({ icon: "help", time: answer.createdAt, title: `${answer.authorName} answered your question`, text: answer.text, question: question.id })));
        return [...replies, ...answers, ...likes].sort((left, right) => right.time.localeCompare(left.time)).slice(0, 5);
    }

    function getPopularTags() {
        const counts = new Map();
        const texts = [
            ...(posts || []).map((post) => post.text),
            ...(questions || []).flatMap((question) => [question.title, question.description, ...question.answers.map((answer) => answer.text)])
        ];
        texts.forEach((text) => (text.match(/(?<=^|\s)#[a-z0-9][\w-]*/gi) || []).forEach((tag) => {
            const key = tag.slice(1).toLowerCase();
            counts.set(key, (counts.get(key) || 0) + 1);
        }));
        return [...counts].sort((left, right) => right[1] - left[1]).slice(0, 8).map(([tag]) => tag);
    }

    function renderSide() {
        const news = getNews();
        setHtml(list("for-you"), news.map((item) => `
            <li><button type="button" ${item.post ? `data-show-post="${escapeHtml(item.post)}"` : `data-question="${escapeHtml(item.question)}"`}>
                ${getIcon(item.icon)}<span><strong>${escapeHtml(item.title)}</strong><span class="note">${escapeHtml(shorten(item.text, 90))}</span></span>
            </button></li>`).join("") || '<li class="note">Replies, answers and likes on your posts show up here.</li>');

        const tags = getPopularTags();
        find("[data-tags-section]").hidden = !tags.length;
        setHtml(find("[data-tags]"), tags.map((tag) => `<button type="button" class="tag" data-tag="${escapeHtml(tag)}">#${escapeHtml(tag)}</button>`).join(""));

        // On AskForge the same questions already stand on the left.
        const popular = (view === "askforge" ? [] : questions || []).filter(({ id }) => view !== "question" || id !== questionId).sort((left, right) => right.answers.length - left.answers.length || right.createdAt.localeCompare(left.createdAt)).slice(0, 3);
        find("[data-popular-section]").hidden = !popular.length;
        setHtml(list("popular"), popular.map((question) => `
            <li><a href="#question-${escapeHtml(question.id)}" data-question="${escapeHtml(question.id)}"><strong>${escapeHtml(question.title)}</strong><span class="note">${question.answers.length ? countWords(question.answers.length, "answer") : "No answer yet"}</span></a></li>`).join(""));
    }

    // ---------- views ----------
    function setView(name) {
        view = name;
        root.dataset.view = name;
        const tab = name === "question" ? "askforge" : name;
        root.querySelectorAll(".tabs button").forEach((button) => {
            button.classList.toggle("active", button.dataset.view === tab);
            button.setAttribute("aria-pressed", button.dataset.view === tab);
        });
        if (name !== "you") root.querySelectorAll("[data-panel]").forEach((panel) => { panel.hidden = panel.dataset.panel !== name; });
        renderSide();
    }

    // Every view of the student page has its own address, so the back button and shared links work.
    function goTo(hash) {
        if (useHash && window.location.hash !== hash) window.history.pushState(null, "", hash);
        applyHash(hash);
    }

    function applyHash(hash) {
        const id = hash.startsWith("#question-") ? decodeURIComponent(hash.slice(10)) : "";
        if (id && questions?.some((question) => question.id === id)) {
            openQuestion(id);
            return;
        }
        // #answer is the old address of an open question.
        setView(id || hash === "#askforge" || hash === "#answer" ? "askforge" : "general");
    }

    // ---------- saving ----------
    async function save(button, action) {
        try {
            await whileBusy(button, action);
        } catch (error) {
            console.error("Unable to save:", error);
            showToast(error.notice || "That did not save. Check your internet and try again.");
        }
    }

    function clearPicture() {
        picture = null;
        forms.post.elements.picture.value = "";
        find("[data-attachment]").hidden = true;
    }

    async function choosePicture() {
        const file = forms.post.elements.picture.files[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            clearPicture();
            showToast("Only pictures work here. For a video, paste its link.");
            return;
        }
        try {
            picture = { label: file.name.slice(0, 120), dataUrl: await shrinkPicture(file) };
            find("[data-attachment] img").src = picture.dataUrl;
            find("[data-attachment]").hidden = false;
        } catch (error) {
            console.error("Unable to read the picture:", error);
            clearPicture();
            showToast("This picture could not be opened. Try a smaller one or a screenshot.");
        }
    }

    const submit = {
        async post(form, button) {
            const text = form.elements.text.value.trim();
            if (!text && !picture) return form.elements.text.focus();
            return save(button, async () => {
                await createCommunityPost({ ...getAuthor(), text, mediaLabel: picture?.label || "", mediaDataUrl: picture?.dataUrl || "" });
                form.elements.text.value = "";
                clearPicture();
            });
        },
        async question(form, button) {
            const description = form.elements.description.value.trim();
            const title = form.elements.title.value.trim() || shorten(description, 72);
            if (!title) return form.elements.title.focus();
            return save(button, async () => {
                await saveContentRecord(CONTENT_PATHS.askForgeQuestions, { ...getAuthor(), id: createClientId(), title: title.slice(0, 140), description, createdAt: new Date().toISOString() });
                form.reset();
                showToast("Your question is posted. The answers show up here, under “For you”.");
            });
        },
        async answer(form, button) {
            const text = form.elements.text.value.trim();
            if (!text) return form.elements.text.focus();
            return save(button, async () => {
                await saveContentRecord(`${CONTENT_PATHS.askForgeQuestions}/${questionId}/answers`, { ...getAuthor(), id: createClientId(), text, createdAt: new Date().toISOString() });
                form.elements.text.value = "";
            });
        },
        async slip(form, button) {
            const { kind, post } = slipFor;
            const text = form.elements.text.value.trim();
            if (!text && !(kind === "edit" && post.hasMedia)) return form.elements.text.focus();
            return save(button, async () => {
                if (kind === "edit") await updateCommunityPost(post.id, text);
                else {
                    await createCommunityPost({
                        ...getAuthor(),
                        text,
                        replyToPostId: post.id,
                        replyToAuthorId: post.authorId,
                        replyToAuthorName: post.authorName,
                        replyToText: shorten(post.text || post.mediaLabel, 140)
                    });
                }
                closeSlip();
            });
        }
    };

    const actions = {
        like: async (post) => {
            try {
                await likeCommunityPost(post.id, !post.likes[user.uid]);
            } catch (error) {
                console.error("Unable to like the post:", error);
                showToast("Your like did not save. Please try again.");
            }
        },
        reply: (post) => openSlip("reply", post),
        edit: (post) => openSlip("edit", post),
        delete: (post) => deleteAfterAsking("Delete this post?", () => deleteCommunityPost(post)),
        "close-slip": closeSlip,
        "remove-picture": clearPicture,
        back: () => goTo("#askforge"),
        "delete-question": () => deleteAfterAsking("Delete this question and its answers?", () => removeContentRecord(CONTENT_PATHS.askForgeQuestions, questionId)),
        "delete-answer": (post, id) => deleteAfterAsking("Delete this answer?", () => removeContentRecord(`${CONTENT_PATHS.askForgeQuestions}/${questionId}/answers`, id))
    };

    root.addEventListener("click", (event) => {
        const target = event.target.closest("[data-action], [data-question], [data-show-post], [data-tag], [data-view]:not(.community)");
        if (!target || event.ctrlKey || event.metaKey) return;
        const { action, id, question, showPost: postId, tag, view: nextView } = target.dataset;
        if (action) actions[action]((posts || []).find((post) => post.id === id), id);
        else if (question) goTo(`#question-${encodeURIComponent(question)}`);
        else if (postId) showPost(postId);
        else if (tag) {
            search.value = `#${tag}`;
            if (view === "question") goTo("#askforge");
            renderAll();
        } else if (nextView === "you") setView("you");
        else goTo(`#${nextView}`);
        if (target.matches("a[data-question]")) event.preventDefault();
    });
    root.addEventListener("submit", (event) => {
        event.preventDefault();
        submit[event.target === slip ? "slip" : event.target.dataset.form](event.target, event.submitter || event.target.querySelector('[type="submit"]'));
    });
    root.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) event.target.closest("form")?.requestSubmit();
        if (event.key === "Escape" && slip.contains(event.target)) closeSlip();
    });
    search.addEventListener("input", () => {
        if (view === "question") goTo("#askforge");
        if (view === "you") goTo("#general");
        renderAll();
    });
    find("[data-unanswered]").addEventListener("change", renderQuestions);
    forms.post.elements.picture.addEventListener("change", choosePicture);
    if (useHash) window.addEventListener("popstate", () => applyHash(window.location.hash));

    function renderAll() {
        renderThreads();
        renderQuestions();
        renderSide();
    }

    watchCommunityPosts((value) => {
        posts = value;
        renderThreads();
        renderSide();
    }, {
        onError: () => {
            hasFailed = true;
            renderThreads();
        }
    });
    watchContentRecords(CONTENT_PATHS.askForgeQuestions, (value) => {
        const isFirst = !questions;
        questions = value.map(normalizeQuestion);
        renderQuestions();
        renderSide();
        if (view === "question") {
            if (getQuestion()) renderQuestion();
            else goTo("#askforge");
        } else if (isFirst && useHash && window.location.hash.startsWith("#question-")) applyHash(window.location.hash);
    });
    applyHash(useHash ? window.location.hash : "");
    renderAll();
    return { showQuestion: (id) => goTo(`#question-${encodeURIComponent(id)}`) };
}
