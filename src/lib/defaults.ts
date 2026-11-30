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
    name: "Tech questions (6 dumb + 6 genuine)",
    guidance: "Exactly half the posts are funny DUMB questions, often framed like 'Some dumb questions I came across on Reddit:' then the question. The other half are genuine, very simple tech questions. Keep them short and simple.",
    prompts: [
      "Genuine: Does incognito or a private tab make you anonymous?",
      "Genuine: Where is the cloud located?",
      "Genuine: Why does restarting a system fix some issues?",
      "Genuine: What happens to a file when it's deleted?",
      "Genuine: Can we restore deleted data from the disk?",
      "Genuine: Why is deleting so quick compared to copying a file?",
      "Dumb: Why doesn't a screenshot show the cracks on my phone screen?",
      "Dumb: Will my laptop get heavier if I load more files into it?",
      "Dumb: Will my computer get a virus if I don't wash my hands before typing?",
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
