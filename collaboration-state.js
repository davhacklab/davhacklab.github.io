import { api, watch } from "./api-client.js";

// One record per pair of people: who asked whom. Contacts are simply the accepted ones.
export const EMPTY_COLLABORATION_STATE = { isOpenToCollaborate: false, inbox: [], sent: [], contacts: [] };

function newestFirst(requests) {
    return requests.sort((left, right) => new Date(right.createdAt || 0) - new Date(left.createdAt || 0));
}

export async function loadUserCollaborationState() {
    const state = await api("GET", "team");
    const inbox = newestFirst(state.inbox);
    const sent = newestFirst(state.sent);

    const contacts = new Map();
    inbox.filter((request) => request.status === "accepted").forEach((request) => contacts.set(request.fromUserId, {
        userId: request.fromUserId,
        name: request.fromUserName,
        email: request.fromUserEmail || "",
        avatar: request.fromUserAvatar
    }));
    sent.filter((request) => request.status === "accepted").forEach((request) => contacts.set(request.toUserId, {
        userId: request.toUserId,
        name: request.toUserName,
        email: request.toUserEmail || "",
        avatar: request.toUserAvatar
    }));

    return { isOpenToCollaborate: state.isOpenToCollaborate, inbox, sent, contacts: [...contacts.values()] };
}

export function watchCollaborationInbox(userId, callback) {
    return watch(`team/${userId}`, "team", callback, (error) => {
        console.error("Unable to watch collaboration requests:", error);
    });
}

export function getPendingCollaborationRequests(state) {
    return state.inbox.filter((request) => request.status === "pending");
}

export function findSentCollaborationRequest(state, userId) {
    return state.sent.find((request) => request.toUserId === userId) || null;
}

export function loadOpenCollaborators() {
    return api("GET", "team/open");
}

export function setOpenToCollaborate(identity, isOpen) {
    return isOpen ? api("PUT", "team/open", { name: identity.name, avatar: identity.avatar }) : api("DELETE", "team/open");
}

export async function sendCollaborationRequest({ fromIdentity, toIdentity, lane = "", projectTitle = "" }) {
    if (fromIdentity.uid === toIdentity.uid) {
        throw new Error("You cannot send a collaboration request to yourself.");
    }

    await api("PUT", `team/requests/${toIdentity.uid}`, {
        fromUserName: fromIdentity.name,
        fromUserAvatar: fromIdentity.avatar,
        toUserName: toIdentity.name,
        toUserAvatar: toIdentity.avatar,
        lane,
        projectTitle
    });
}

export function respondToCollaborationRequest({ fromUserId, decision }) {
    return api("PATCH", `team/requests/${fromUserId}`, { status: decision === "accepted" ? "accepted" : "declined" });
}
