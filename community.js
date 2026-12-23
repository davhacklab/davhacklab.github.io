import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { auth } from "./portal-data.js";
import { guardStudentPortal } from "./account-access.js";
import { mountCommunityExperience } from "./community-experience.js";

let isMounted = false;

onAuthStateChanged(auth, async (user) => {
    if (!(await guardStudentPortal(user)) || isMounted) return;
    isMounted = true;
    mountCommunityExperience({ root: document.getElementById("communityRoot"), user, useHash: true });
});
