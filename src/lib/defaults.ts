export const DEFAULT_CATEGORIES: { name: string; guidance: string; prompts: string[] }[] = [
  {
    name: "Connect & greetings",
    guidance: "Networking and greeting posts for founders, solo builders and indie devs. Greetings must match the local time (afternoon / evening / night) and carry some humour or a playful add-on.",
    prompts: [
      "Hey founders, solo builders, indie devs, let's connect",
      "Hi, if you are into AI, tech, SaaS, solo development, let's connect and grow",
      "Small accounts, let's support each other",
      "What's holding you back from posting?",
      "Don't give excuses to post",
      "You will never be ready, just post it",
      "Good morning, how is it going?",
      "Good afternoon / Good evening / Good night posts with some add-ons",
      "If you just post content you will not get followers. Reply to comments, respond to your DMs",
      "I travel 1 hour every evening. Guess what I do? I laugh at X comments",
      "Noticed something: some people follow only if you follow first, some never follow back, some follow back and unfollow later",
    ],
  },
  {
    name: "Builder check-ins",
    guidance: "Simple questions that invite builders to reply about their work, plans and links.",
    prompts: [
      "What are your plans for today?",
      "Are you shipping anything today?",
      "Coffee and code is a vibe, total vibe. I mean vibe coding",
      "What's the progress of your product?",
      "Built something worth clicking? Drop your link here",
      "Drop your project link, I will review it",
      "What's your goal for this week?",
      "How is your weekend, building or resting?",
      "What have you achieved this week?",
    ],
  },
  {
    name: "Tech debates & questions",
    guidance: "Half are debate starters: naive takes on architecture or relatable developer irony that make engineers jump into the replies. Half are genuine, very simple tech questions. Write like a passing thought, e.g. \"Quick question popped up in my mind, ...\". Simple everyday English, no fancy words.",
    prompts: [
      "Debate: Quick question popped up in my mind, do people who write assembly still exist?",
      "Debate: Why pay for AWS when my old laptop can stay on under the desk as a server?",
      "Debate: Does a todo app with 10 users really need microservices?",
      "Debate: Is a monolith still a bad word, or did we just make things complicated for fun?",
      "Debate: Do you really need Kubernetes, or is one VPS enough for most startups?",
      "Debate: Tabs or spaces, and why are we still fighting about it?",
      "Irony: git push --force on a Friday evening. Who else lives dangerously?",
      "Irony: Spent 2 hours centering a div. Flexbox, why do you hate me?",
      "Irony: Turned it off and on again. It worked. Nobody knows why.",
      "Irony: Has anyone ever read a Kubernetes error log and said yes, this makes sense?",
      "Genuine: Does incognito or a private tab make you anonymous?",
      "Genuine: Where is the cloud actually located?",
      "Genuine: Why does restarting a system fix some issues?",
      "Genuine: What happens to a file when it is deleted?",
      "Genuine: Can we restore deleted data from the disk?",
      "Genuine: Why is deleting so quick compared to copying a file?",
    ],
  },
  {
    name: "Motivation & AI insights",
    guidance: "Mix of motivation, encouragement and practical AI talk. Keep facts general and safe; don't invent specific release dates or benchmark numbers.",
    prompts: [
      "Motivational post",
      "Encouragement post for solo developers",
      "Appreciating how developers sit for hours to build something",
      "Take a break post",
      "About consistency",
      "Smart work post",
      "How to use AI tokens in a better way",
      "How to track AI usage for the day",
      "What are the latest models in each top AI",
      "Latest news about AI models",
      "Comparison between AI models",
      "Which model is best for which task",
      "Best open source software or tools available",
      "Tools that are helpful for solo developers",
    ],
  },
];

export const VOICE = `You write X (Twitter) posts for an indie builder. Voice:
- Sounds like a real human typing, never like a bot or marketer. Casual, lowercase-friendly, short sentences, occasional slang.
- Loves movies: drop Hollywood movie references or quotes where they fit naturally (not in every post).
- Sarcastic in a light, friendly way at times, but also respectful and genuinely curious about people.
- Humour in greetings.
- Max 260 characters. At most 1 hashtag, often none. Emojis rarely (0-1).
- No "Excited to announce", no "In today's fast-paced world", no "Let's dive in", no em dashes.`;
