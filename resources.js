import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { CONTENT_PATHS, DEFAULT_RESOURCES, auth, escapeHtml, safeUrl, watchContent } from "./portal-data.js";
import { getIcon, guardStudentPortal } from "./account-access.js";

const resourceList = document.getElementById("resourceList");
let isWatching = false;

function renderResources(resources) {
    resourceList.innerHTML = (Array.isArray(resources) ? resources : DEFAULT_RESOURCES).map((resource) => `
        <li>
            <a href="${escapeHtml(safeUrl(resource.url))}">
                <h2>${escapeHtml(resource.title || "Untitled resource")}</h2>
                <div>
                    <p>${escapeHtml(resource.description || "")}</p>
                    <p class="note">${[resource.badge, resource.meta, resource.footerLeft].filter(Boolean).map(escapeHtml).join(" · ")}</p>
                </div>
                <span class="btn">${escapeHtml(resource.footerRight || "Open")}${getIcon("right")}</span>
            </a>
        </li>`).join("")
        || `<li class="empty"><strong>Nothing here yet</strong>New resources show up as soon as a teacher adds one.</li>`;
}

onAuthStateChanged(auth, async (user) => {
    if (!(await guardStudentPortal(user)) || isWatching) return;
    isWatching = true;
    watchContent(CONTENT_PATHS.resources, DEFAULT_RESOURCES, renderResources);
});
