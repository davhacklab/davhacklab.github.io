export const CONTENT_PATHS = {
    overviewTasks: "portalContent/overviewTasks",
    resources: "portalContent/resources",
    videoCourses: "portalContent/videoCourses",
    events: "portalContent/events",
    authorityArticles: "portalContent/authorityArticles",
    studentArticles: "portalContent/studentArticles",
    dashboardAnnouncement: "portalContent/dashboardAnnouncement",
    askForgeQuestions: "portalContent/askForgeQuestions"
};

export const DEFAULT_DASHBOARD_ANNOUNCEMENT = {
    id: "dashboard-announcement",
    eyebrow: "Latest announcement",
    title: "",
    summary: "",
    details: "",
    imageUrl: "",
    ctaLabel: "Open details",
    ctaUrl: "",
    isActive: false,
    updatedAt: ""
};

export const DEFAULT_OVERVIEW_TASKS = [];

export const DEFAULT_RESOURCES = [
    {
        id: "resource-video-courses",
        type: "video",
        badge: "Watch",
        meta: "Free",
        title: "Video Courses",
        description: "Follow a course lesson by lesson. Your progress is saved to your dashboard.",
        footerLeft: "Learn step by step",
        footerRight: "Open courses",
        url: "video-courses.html"
    },
    {
        id: "resource-articles",
        type: "reading",
        badge: "Read",
        meta: "By mentors and students",
        title: "Articles",
        description: "Guides and write-ups from the club. You can publish your own too.",
        footerLeft: "Good for revision",
        footerRight: "Open articles",
        url: "article.html"
    },
    {
        id: "resource-ask",
        type: "reading",
        badge: "Ask",
        meta: "Answered by the club",
        title: "Ask a Question",
        description: "Stuck on an error? Post it on AskForge and get help from mentors and other students.",
        footerLeft: "When you are stuck",
        footerRight: "Ask now",
        url: "community.html#askforge"
    }
];

// Starter list until a teacher saves their own. Each course is one public video and names who made it.
export const DEFAULT_VIDEO_COURSES = [
    {
        id: "video-course-javascript-foundations",
        title: "Introduction to JavaScript",
        playlistLabel: "Web development",
        lessonCount: "1 video",
        accessLabel: "FREE",
        description: "Set up your editor and write your first JavaScript.",
        imageUrl: "",
        mentorAvatars: [],
        ctaLabel: "Start watching",
        courseUrl: "course-player.html",
        playerEmbedUrl: "https://www.youtube.com/embed/ER9SspLe4Hg",
        authorsLine: "Video by CodeWithHarry on YouTube",
        overviewParagraphs: ["Set up your editor and write your first JavaScript."],
        sessionNotes: ["Type the code along with the video instead of only watching it."],
        sections: [{
            id: "section-1",
            title: "Getting started",
            meta: "1 video",
            lessons: [{ id: "lesson-js-intro", title: "Introduction to JavaScript and setup", videoUrl: "https://www.youtube.com/embed/ER9SspLe4Hg" }]
        }]
    },
    {
        id: "video-course-computer-science",
        title: "Introduction to Programming and Computer Science",
        playlistLabel: "Computer science",
        lessonCount: "1 video",
        accessLabel: "FREE",
        description: "The ideas behind every language: variables, loops, functions and how to think through a problem.",
        imageUrl: "images/python.png",
        mentorAvatars: [],
        ctaLabel: "Start watching",
        courseUrl: "course-player.html",
        playerEmbedUrl: "https://www.youtube.com/embed/zOjov-2OZ0E",
        authorsLine: "Video by freeCodeCamp.org on YouTube",
        overviewParagraphs: ["The ideas behind every language: variables, loops, functions and how to think through a problem."],
        sessionNotes: ["It is a long video. Stop after each topic and try it yourself."],
        sections: [{
            id: "section-1",
            title: "Full course",
            meta: "1 video",
            lessons: [{ id: "lesson-cs-full", title: "Introduction to programming", videoUrl: "https://www.youtube.com/embed/zOjov-2OZ0E" }]
        }]
    },
    {
        id: "video-course-speaking",
        title: "Think Fast, Talk Smart",
        playlistLabel: "Presenting",
        lessonCount: "1 video",
        accessLabel: "FREE",
        description: "Speak clearly when you demo a project, even when you did not prepare an answer.",
        imageUrl: "",
        mentorAvatars: [],
        ctaLabel: "Start watching",
        courseUrl: "course-player.html",
        playerEmbedUrl: "https://www.youtube.com/embed/HAnw168huqA",
        authorsLine: "Talk from Stanford on YouTube",
        overviewParagraphs: ["Speak clearly when you demo a project, even when you did not prepare an answer."],
        sessionNotes: ["Try one of the techniques in your next club demo."],
        sections: [{
            id: "section-1",
            title: "Talk",
            meta: "1 video",
            lessons: [{ id: "lesson-speaking", title: "Think Fast, Talk Smart", videoUrl: "https://www.youtube.com/embed/HAnw168huqA" }]
        }]
    }
];

export const DEFAULT_EVENTS = [];

export const DEFAULT_AUTHORITY_ARTICLES = [
    {
        id: "authority-build-logs",
        role: "authority",
        title: "How to document experiments so your next build moves faster",
        summary: "DHIVE mentors outline a repeatable way to capture ideas, tests, and lessons so every student can improve without losing context.",
        supportNote: "A clear build log should help the next student repeat your wins and avoid your dead ends.",
        body: `## Start with the decision, not the diary

Students usually lose time because they write down what happened instead of why a choice was made. A useful build log opens with the decision itself: what changed, what was tested, and what the team expected to learn. That makes the article valuable even for someone who never saw the original project.

## Keep every experiment in the same frame

Use one consistent structure for each experiment:

- what you tried
- why you tried it
- what result you saw
- what you changed next

When every section follows the same pattern, mentors can scan faster and future collaborators can spot the real turning points instead of guessing.

## Capture the small evidence

Do not wait for a perfect case study. A screenshot, one failed prompt, a short bug note, or a two-line metric is often enough to explain why a change mattered. Those small proofs make your next article stronger and your next build faster because you are not rebuilding the reasoning from memory.

## Close with the next-action lesson

The best article ending is not a slogan. It is a specific rule the next student can use immediately. End with one practical sentence that says what to repeat, what to avoid, and what signal to watch first during the next build cycle.`,
        author: "DHIVE Editorial Desk",
        meta: "Official reading track",
        topic: "Build Systems",
        readTime: "6 min read",
        avatar: "images/logo.png"
    },
    {
        id: "authority-demo-days",
        role: "authority",
        title: "Designing demo days so every student can ship with clarity",
        summary: "A practical structure for presenting projects, collecting feedback, and making every demo feel confident instead of rushed.",
        supportNote: "A demo works better when the audience knows the problem, the build choice, and the proof in under two minutes.",
        body: `## Build the demo around one clear promise

Every good demo begins with a single promise: what the project helps a person do better. If the audience cannot repeat that promise after the first minute, the rest of the presentation feels noisy.

## Show the journey in three beats

Keep the structure simple:

1. the problem you noticed
2. the thing you built
3. the evidence that it worked

This order helps students avoid overexplaining process before the audience understands the result.

## Reduce visual clutter before review day

The strongest student demos usually remove more than they add. Cut extra slides, hide unfinished branches, and make the live path obvious. If a viewer has to ask where to look, the story is still too crowded.

## Collect feedback with categories

After the presentation, separate feedback into three groups: clarity, usefulness, and next-step ideas. That gives the team something actionable instead of one mixed pile of comments. It also turns demo day into a planning tool instead of a one-time performance.`,
        author: "DHIVE Authority",
        meta: "Mentor reviewed",
        topic: "Presentation",
        readTime: "4 min read",
        avatar: "images/logo.png"
    },
    {
        id: "authority-review-checklist",
        role: "authority",
        title: "The review checklist we use before any DHIVE article goes live",
        summary: "Use this editorial checklist to sharpen structure, improve readability, and keep technical writeups clear for the whole student community.",
        supportNote: "If an article is hard to scan, it will also be hard to remember.",
        body: `## Check the opening first

The first paragraph should answer three questions immediately:

- what the article is about
- why the reader should care
- what kind of lesson they will leave with

If the opening hides those answers, the article is not ready.

## Make the structure visible

Readers should be able to scan the page and understand the shape of the article before reading every line. Use headings, short paragraphs, lists, and code blocks where they actually help the explanation.

## Keep examples concrete

Replace vague phrases like "we improved the system" with direct evidence. Name the prompt, bug, UI change, workflow step, or metric. Specific examples make technical writing feel trustworthy.

## End with a reusable takeaway

The closing line should give the student a rule, pattern, or checkpoint they can reuse in their own work. Good endings do not just summarize; they transfer judgment.`,
        author: "DHIVE Content Team",
        meta: "Pinned guidance",
        topic: "Writing Quality",
        readTime: "5 min read",
        avatar: "images/logo.png"
    }
];

export const DEFAULT_STUDENT_PROFILE = {
    displayName: "Student",
    role: "student",
    email: "",
    headline: "",
    classSection: "",
    school: "",
    track: "",
    location: "",
    bio: "",
    phone: "",
    portfolioUrl: "",
    teacherTags: [],
    courseProgress: {},
    stats: {
        completedCourses: 0,
        attendedEvents: 0,
        submittedProjects: 0,
        completedAssignments: 0
    },
    progress: [],
    assignments: []
};
