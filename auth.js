import {
    GoogleAuthProvider,
    browserLocalPersistence,
    browserSessionPersistence,
    createUserWithEmailAndPassword,
    getAdditionalUserInfo,
    onAuthStateChanged,
    sendEmailVerification,
    sendPasswordResetEmail,
    setPersistence,
    signInWithEmailAndPassword,
    signInWithPopup,
    signOut,
    updateProfile
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { auth, ensureStudentProfile, getUserRole, isListedTeacher } from "./portal-data.js";
import { readStorage, showProblem, showToast, whileBusy, writeStorage } from "./account-access.js";
import { createTide } from "./tide.js";

const $ = (id) => document.getElementById(id);
const REMEMBER_KEY = "hacklab.auth.rememberMe";
const form = $("entryForm");
const { elements } = form;
const message = form.querySelector(".form-message");
const submitButton = form.querySelector('[type="submit"]');
const tide = createTide($("sea"), $("waterline"), $("seaMark"));

// One form for both, so nothing typed is lost on the way from one to the other.
const VIEWS = {
    login: {
        page: "Log in",
        title: "<span>Welcome back</span> <em>to the club</em>",
        text: "Your week, your courses and your projects are where you left them.",
        button: "Log in",
        other: 'New here? <a href="#join">Create an account</a>',
        autocomplete: "current-password",
        placeholder: "Your password…",
        water: [[0.42, 0.62, 0.4, 0.26, 0.34, 0.5, 0.36], 1]
    },
    join: {
        page: "Create an account",
        title: "<span>Join the club</span> <em>and start at 0 m</em>",
        text: "Every lesson you finish takes you 10 m deeper, every project you share 50 m.",
        button: "Create account",
        other: 'Already a member? <a href="#login">Log in</a>',
        autocomplete: "new-password",
        placeholder: "6 characters or more…",
        water: [[0.22, 0.36, 0.7, 0.5, 0.3, 0.42, 0.3], 2]
    }
};
let isJoining = false;
let isLeaving = false; // someone is logging in right now, so this page must not send them on by itself

const ERRORS = {
    "auth/invalid-login-credentials": "The email or password is not right.",
    "auth/invalid-credential": "The email or password is not right.",
    "auth/wrong-password": "The email or password is not right.",
    "auth/user-not-found": "There is no account with this email yet.",
    "auth/invalid-email": "That email address does not look right.",
    "auth/email-already-in-use": "This email already has an account. Log in instead.",
    "auth/weak-password": "Use at least 6 characters for your password.",
    "auth/popup-closed-by-user": "The Google window was closed before you were done.",
    "auth/cancelled-popup-request": "The Google window was closed before you were done.",
    "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this page and try again.",
    "auth/network-request-failed": "We could not reach DHIVE. Check your internet and try again.",
    "auth/operation-not-supported-in-this-environment": "Google does not work in this browser. Open the page in Chrome, Edge or Safari.",
    "auth/account-exists-with-different-credential": "This email already logs in with a password. Use that instead.",
    "auth/user-disabled": "This account is switched off. Please ask a DHIVE mentor.",
    "auth/too-many-requests": "Too many tries. Wait a few minutes, then try again.",
    "auth/unauthorized-domain": "Logging in is not allowed from this address. Please tell a DHIVE mentor."
};

function showView() {
    isJoining = window.location.hash === "#join";
    const view = VIEWS[isJoining ? "join" : "login"];
    document.title = `${view.page} - DHIVE`;
    $("entryTitle").innerHTML = view.title;
    $("entryText").textContent = view.text;
    $("entrySwitch").innerHTML = view.other;
    $("nameField").hidden = !isJoining;
    $("forgotButton").hidden = isJoining;
    submitButton.textContent = view.button;
    elements.password.autocomplete = view.autocomplete;
    elements.password.placeholder = view.placeholder;
    message.textContent = "";
    tide.show(...view.water);
}

// The first thing that is missing, as [field, what to say].
function findProblem() {
    if (isJoining && !elements.name.value.trim()) return ["name", "Type your name."];
    if (!elements.email.value.trim()) return ["email", "Type your email."];
    if (!elements.email.validity.valid) return ["email", ERRORS["auth/invalid-email"]];
    if (!elements.password.value) return ["password", "Type your password."];
    if (isJoining && elements.password.value.length < 6) return ["password", ERRORS["auth/weak-password"]];
    return null;
}

// The new member gets the short tour on their first visit.
function rememberTour(user) {
    writeStorage(`hacklab.dashboard.walkthrough.pending.v1.${user.uid}`, "pending");
}

// Runs after every kind of login: makes sure the profile exists, then opens the right home page.
async function openHome(user, name = "") {
    if (await isListedTeacher(user) && !user.emailVerified) {
        // Anyone can register a teacher's address with a password, so teachers must prove they own the inbox.
        await sendEmailVerification(user);
        await signOut(auth);
        throw new Error("We sent a link to your email. Open it to confirm this is your teacher account, then log in again.");
    }

    const role = await getUserRole(user);
    if (role === "student") {
        try {
            await ensureStudentProfile(user, name);
        } catch (error) {
            console.warn("Unable to prepare the student profile:", error);
        }
    }
    window.location.href = role === "teacher" ? "teacher-dashboard.html" : "dashboard.html";
    await new Promise(() => {}); // the button stays busy until the next page is there
}

// "Stay logged in" can be set before or after the login. Afterwards it moves the account to the right storage.
function setRemember() {
    return setPersistence(auth, elements.remember.checked ? browserLocalPersistence : browserSessionPersistence);
}

async function enter(button, login) {
    isLeaving = true;
    message.textContent = "";
    try {
        await whileBusy(button, login);
    } catch (error) {
        console.error("Unable to log in:", error);
        isLeaving = false;
        message.textContent = ERRORS[error.code] || (error.code ? "That did not work. Please try again." : error.message);
    }
}

form.addEventListener("submit", (event) => {
    event.preventDefault();
    const problem = findProblem();
    if (problem) {
        showProblem(form, ...problem);
        return;
    }
    const name = elements.name.value.trim();
    const email = elements.email.value.trim();
    const password = elements.password.value;
    enter(submitButton, async () => {
        await setRemember();
        if (!isJoining) {
            const { user } = await signInWithEmailAndPassword(auth, email, password);
            await openHome(user);
            return;
        }
        const { user } = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(user, { displayName: name });
        rememberTour(user);
        await openHome(user, name);
    });
});

$("googleButton").addEventListener("click", () => enter($("googleButton"), async () => {
    // The window must open right on the click. Browsers block one that comes after waiting for something else.
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" }); // school computers are shared
    const result = await signInWithPopup(auth, provider);
    await setRemember();
    if (getAdditionalUserInfo(result)?.isNewUser) rememberTour(result.user);
    await openHome(result.user);
}));

$("forgotButton").addEventListener("click", async () => {
    if (!elements.email.value.trim() || !elements.email.validity.valid) {
        showProblem(form, "email", "Type your email first. We send you a link to set a new password.");
        return;
    }
    try {
        await whileBusy($("forgotButton"), () => sendPasswordResetEmail(auth, elements.email.value.trim()));
        showToast("If this email has an account, a link is on its way. Look in spam, too.", { label: "OK", run() {} });
    } catch (error) {
        console.error("Unable to send the reset link:", error);
        message.textContent = ERRORS[error.code] || "That did not work. Please try again.";
    }
});

$("showPassword").addEventListener("click", (event) => {
    const isHidden = elements.password.type === "password";
    elements.password.type = isHidden ? "text" : "password";
    event.target.textContent = isHidden ? "Hide" : "Show";
    event.target.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
});

elements.remember.checked = readStorage(REMEMBER_KEY) === true;
elements.remember.addEventListener("change", () => writeStorage(REMEMBER_KEY, elements.remember.checked));
window.addEventListener("hashchange", () => {
    showView();
    elements[isJoining ? "name" : "email"].focus();
});
showView();

// Someone who is still logged in goes straight on.
onAuthStateChanged(auth, async (user) => {
    if (!user || isLeaving) return;
    try {
        const role = await getUserRole(user);
        if (!isLeaving) window.location.href = role === "teacher" ? "teacher-dashboard.html" : "dashboard.html";
    } catch (error) {
        console.warn("Unable to open the home page:", error);
    }
});
