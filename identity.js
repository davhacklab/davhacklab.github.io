// Asks a member to confirm who they are, the first time they write something others can read.
// The server decides when this is needed (getWriter in server/api.js). This is only the window for it.
import { sendEmailVerification, updateProfile } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { showProblem, whileBusy } from "./account-access.js";
import { auth, getDisplayName, updateStudentProfile } from "./portal-data.js";

const sheet = document.createElement("dialog");
sheet.className = "sheet";
sheet.setAttribute("aria-labelledby", "identityTitle");

const STEPS = {
    "verify-email": {
        title: "Confirm your email",
        text: "We only show posts from people we can reach. Open the link we send you, then come back here. What you wrote stays.",
        fields: '<div class="window-actions"><button type="button" class="btn" data-send>Send me the link</button></div>',
        button: "I opened the link",
        async save(form) {
            const user = auth.currentUser;
            await user.reload();
            if (!user.emailVerified) {
                form.querySelector(".form-message").textContent = "Your email is not confirmed yet. Open the link in it first. Look in spam, too.";
                return false;
            }
            await user.getIdToken(true); // the old token still says "not confirmed"
            return true;
        }
    },
    "add-identity": {
        title: "Who is posting?",
        text: "Use your real name, as in the school register. Everyone sees your name on what you post. Only teachers see your class and email.",
        fields: `
            <label>Full name <input type="text" name="name" maxlength="60" autocomplete="name" /></label>
            <label>Class and section <input type="text" name="classSection" maxlength="16" placeholder="9-B…" autocomplete="off" /></label>`,
        button: "Save and post",
        async save(form) {
            const displayName = form.elements.name.value.trim();
            const classSection = form.elements.classSection.value.trim();
            if (!/^\p{L}[\p{L}\p{M} .'-]+$/u.test(displayName)) return showProblem(form, "name", "Type your real name, with letters only.");
            if (!/^(1[0-2]|[1-9])[ -]?[A-Za-z]{1,12}$/.test(classSection)) return showProblem(form, "classSection", "Type your class and section, like 9-B or 11 Science.");
            await updateStudentProfile(auth.currentUser.uid, (profile) => ({ ...profile, displayName, classSection }));
            await updateProfile(auth.currentUser, { displayName });
            return true;
        }
    }
};

// Resolves to true once the step is done, false if the person closes the window.
export function confirmIdentity(code) {
    const step = STEPS[code];
    sheet.innerHTML = `
        <h2 id="identityTitle">${step.title}</h2>
        <p>${step.text}</p>
        <form class="form" novalidate>
            ${step.fields}
            <p class="form-message" role="status"></p>
            <div class="window-actions">
                <button type="submit" class="btn btn-primary">${step.button}</button>
                <button type="button" class="btn" data-close-dialog>Cancel</button>
            </div>
        </form>`;
    const form = sheet.querySelector("form");
    const message = form.querySelector(".form-message");
    let isDone = false;

    if (form.elements.name) form.elements.name.value = getDisplayName(auth.currentUser, "");
    form.querySelector("[data-send]")?.addEventListener("click", async ({ target }) => {
        try {
            await whileBusy(target, () => sendEmailVerification(auth.currentUser));
            message.textContent = `We sent a link to ${auth.currentUser.email}. Look in spam, too.`;
            target.textContent = "Send it again";
        } catch (error) {
            console.error("Unable to send the link:", error);
            message.textContent = error.code === "auth/too-many-requests" ? "We sent a link a moment ago. Wait a few minutes before the next one." : "The link was not sent. Check your internet and try again.";
        }
    });
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        try {
            await whileBusy(form.querySelector('[type="submit"]'), async () => { isDone = await step.save(form) === true; });
            if (isDone) sheet.close();
        } catch (error) {
            console.error("Unable to confirm who this is:", error);
            message.textContent = error.notice || "That did not save. Check your internet and try again.";
        }
    });

    document.body.append(sheet);
    sheet.showModal();
    return new Promise((resolve) => { sheet.onclose = () => resolve(isDone); });
}
