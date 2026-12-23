import { signOut } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { formatMetres } from "./course-content.js";
import { auth, escapeHtml, getDisplayName, getUserRole, safeUrl } from "./portal-data.js";

export function showPageError(text) {
    let notice = document.querySelector(".page-error");
    if (!notice) {
        notice = document.createElement("p");
        notice.className = "page-error";
        notice.setAttribute("role", "alert");
        document.body.prepend(notice);
    }
    notice.textContent = text;
}

window.addEventListener("dhive:load-failed", () => showPageError("Some of this page did not load. Check your internet. We keep trying."));
window.addEventListener("dhive:load-recovered", () => document.querySelector(".page-error")?.remove());

const toast = document.createElement("div");
toast.className = "toast";
toast.setAttribute("role", "status");
let toastTimer = 0;

// A short line at the bottom, with one button if `action` ({ label, run }) is given.
export function showToast(text, action) {
    const label = document.createElement("span");
    label.textContent = text;
    toast.replaceChildren(label);
    if (action) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn btn-ghost";
        button.textContent = action.label;
        button.onclick = () => {
            toast.remove();
            action.run();
        };
        toast.append(button);
    }
    // Nothing outside an open window can be clicked, so the line goes into it and leaves it when it closes.
    const openWindow = document.querySelector("dialog[open]");
    (openWindow || document.body).append(toast);
    openWindow?.addEventListener("close", () => {
        if (toast.isConnected) document.body.append(toast);
    }, { once: true });
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.remove(), action ? 7000 : 4000);
}

export function getIcon(name) {
    return `<svg aria-hidden="true"><use href="images/icons.svg#${name}" /></svg>`;
}

export function getFace(url, size) {
    return `<img class="face" src="${escapeHtml(safeUrl(url, "images/avatar.png"))}" alt="" width="${size}" height="${size}" loading="lazy" />`;
}

// Live data arrives often. Only real changes are written, and the button someone is on keeps its focus (it needs an id).
export function setHtml(element, html) {
    if (element.dataset.html === html) return false;
    const focusedId = element.contains(document.activeElement) ? document.activeElement.id : "";
    element.dataset.html = html;
    element.innerHTML = html;
    if (focusedId) document.getElementById(focusedId)?.focus({ preventScroll: true });
    return true;
}

// The same for a list of [key, html] rows: only new and changed rows are touched, so pictures and half-written replies stay.
export function setRows(list, rows) {
    const old = new Map([...list.children].map((row) => [row.dataset.key, row]));
    rows.forEach(([key, html], index) => {
        const row = old.get(key) || document.createElement("li");
        row.dataset.key = key;
        setHtml(row, html);
        if (list.children[index] !== row) list.insertBefore(row, list.children[index] || null);
        old.delete(key);
    });
    old.forEach((row) => row.remove());
}

// What a page remembers on this device. Blocked or full storage only means it forgets.
export function readStorage(key) {
    try {
        return JSON.parse(window.localStorage.getItem(key)) || {};
    } catch {
        return {};
    }
}

export function writeStorage(key, value) {
    try {
        window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        console.warn("Unable to remember this on the device:", error);
    }
}

// The button shows that something is being saved and cannot be pressed twice.
export async function whileBusy(button, action) {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    try {
        await action();
    } finally {
        button.disabled = false;
        button.removeAttribute("aria-busy");
    }
}

const question = document.createElement("dialog");
question.className = "sheet";
question.setAttribute("aria-labelledby", "questionTitle");
question.innerHTML = `
    <h2 id="questionTitle"></h2>
    <p></p>
    <form class="window-actions" method="dialog">
        <button class="btn btn-danger">Delete</button>
        <button class="btn" autofocus>Cancel</button>
    </form>`;

// Resolves to true only if the person really wants to delete it.
function askToDelete(title, text = "This cannot be undone.") {
    question.querySelector("h2").textContent = title;
    question.querySelector("p").textContent = text;
    document.body.append(question);
    question.showModal();
    return new Promise((resolve) => {
        question.querySelector(".btn-danger").onclick = () => resolve(true);
        question.onclose = () => resolve(false);
    });
}

// Asks first, then deletes and says how it went.
export async function deleteAfterAsking(title, action, text) {
    if (!(await askToDelete(title, text))) return;
    try {
        await action();
        showToast("Deleted");
    } catch (error) {
        console.error("Unable to delete:", error);
        showToast("That did not delete. Please try again.");
    }
}

// Says what is missing in a form and puts the cursor there.
export function showProblem(form, name, text) {
    form.querySelector(".form-message").textContent = text;
    form.elements[name].focus();
}

// Saves what a window holds, then closes it. If that fails, it stays open with everything in it.
export async function saveWindow(form, action, text) {
    try {
        await whileBusy(form.querySelector('[type="submit"]'), action);
        form.closest("dialog").close();
        showToast(text);
    } catch (error) {
        console.error("Unable to save:", error);
        form.querySelector(".form-message").textContent = error.notice || "That did not save. Check your internet and try again.";
    }
}

// Every window closes with its close button, Escape and a click beside it. A window with a form in it
// ignores the click beside it, so nobody loses what they typed.
document.addEventListener("click", (event) => {
    const dialog = event.target.closest("dialog");
    if (!dialog) return;
    const box = dialog.getBoundingClientRect();
    const isBeside = event.target === dialog && event.detail > 0
        && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom);
    if (event.target.closest("[data-close-dialog]") || (isBeside && !dialog.querySelector("form:not([hidden])"))) dialog.close();
});

// A complaint about a form goes away once the person starts to fix it.
document.addEventListener("input", (event) => {
    const message = event.target.closest("form")?.querySelector(".form-message");
    if (message) message.textContent = "";
});

function getDepthKey() {
    return `dhive.depth.${auth.currentUser?.uid}`;
}

// How deep the student is, under the name in the menu. Only the dashboard loads enough to count it,
// so the other pages repeat its last answer. Logging out clears it.
export function showDepth(text) {
    const place = document.querySelector(".account-depth");
    place.textContent = text;
    place.hidden = !text;
    try {
        sessionStorage.setItem(getDepthKey(), text);
    } catch {
        // Blocked storage only means the other pages show no depth.
    }
}

// A finished lesson counts at once, without waiting for the home page to count everything again.
export function addDepth(metres) {
    const now = document.querySelector(".account-depth").textContent.replace(/\D/g, "");
    if (now) showDepth(formatMetres(Number(now) + metres));
}

function showAccount(user) {
    document.querySelector(".account-name").textContent = getDisplayName(user, "Your account");
    document.querySelector(".account img").src = safeUrl(user.photoURL, "images/avatar.png");
    try {
        const depth = sessionStorage.getItem(getDepthKey());
        if (depth) showDepth(depth);
    } catch {
        // See above.
    }
}

async function guardPortal(user, requiredRole, otherPage) {
    if (!user) {
        window.location.href = "auth.html";
        return false;
    }

    showAccount(user);
    try {
        if (await getUserRole(user) === requiredRole) return true;
        window.location.href = otherPage;
    } catch (error) {
        console.error("Unable to check this account:", error);
        showPageError("We could not reach DHIVE. Check your internet and reload the page.");
    }
    return false;
}

export function guardStudentPortal(user) {
    return guardPortal(user, "student", "teacher-dashboard.html");
}

export function guardTeacherPortal(user) {
    return guardPortal(user, "teacher", "dashboard.html");
}

document.getElementById("logoutBtn")?.addEventListener("click", async () => {
    try {
        await signOut(auth);
        // The next person on a shared school computer must not see this account's cached pages.
        sessionStorage.clear();
        window.location.href = "auth.html";
    } catch (error) {
        console.error("Unable to log out:", error);
        showPageError("We could not log you out. Please try again.");
    }
});
