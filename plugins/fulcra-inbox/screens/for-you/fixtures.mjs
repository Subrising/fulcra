// Made-up cards for the For you screen. No real project, person or file.
import { checkCard } from "../../shared/for-you/card.mjs";
const owner = { sessionId: "00000000-0000-4000-8000-000000000001", name: "Paper Lantern lead" };
const base = {
  project: "Paper Lantern",
  ifSkipped: "Nothing moves until you answer.",
  seconds: 30,
  askedAt: "2026-01-02T03:04:05Z",
  owner,
  source: { evidence: "Made up for a screen check." },
};
/** `files` is the address that serves the test media. */
export function fixtureCards(files) {
  const media = (kind, name, label) => ({ kind, url: `${files}/${name}`, label });
  const option = (key, label, result, more = {}) => ({ key, label, result, ...more });
  const cards = {
    pickWide: {
      ...base,
      id: "opening",
      kind: "pick",
      question: "Which opening is better?",
      why: "The film can be finished today.",
      options: [
        option("a", "Harbour at dawn", "The film starts slow and calm.", {
          media: media("video", "wide-a", "Harbour at dawn"),
        }),
        option("b", "Market at night", "The film starts loud and busy.", {
          recommended: true,
          media: media("video", "wide-b", "Market at night"),
        }),
      ],
    },
    pickTall: {
      ...base,
      id: "short-clip",
      kind: "pick",
      question: "Which short clip goes out first?",
      options: [
        option("a", "Lantern close up", "It goes out tomorrow.", {
          media: media("video", "tall-a", "Lantern close up"),
        }),
        option("b", "Street walk", "It goes out tomorrow.", {
          media: media("video", "tall-b", "Street walk"),
        }),
      ],
    },
    pickSound: {
      ...base,
      id: "voice",
      kind: "pick",
      question: "Which voice reads the story?",
      options: ["Warm", "Bright", "Deep", "Quiet"].map((name, i) =>
        option(`v${i}`, name, "This voice reads all six parts.", {
          media: media("audio", `sound-${i % 2 ? "b" : "a"}?v=${i}`, `${name} voice`),
          ...(i === 0 ? { recommended: true } : {}),
        }),
      ),
    },
    review: {
      ...base,
      id: "film-check",
      kind: "review",
      question: "Is the film ready to go out?",
      why: "It is the last check before the page is made.",
      media: [media("video", "wide-a", "The film")],
      options: [
        option("good", "Good", "The film goes on the page tonight.", { recommended: true }),
        option("fix", "Fix it first", "The team changes what you marked."),
      ],
      seconds: 100,
    },
    reviewPicture: {
      ...base,
      id: "poster",
      kind: "review",
      question: "Is this poster right?",
      media: [media("image", "picture", "The poster")],
      options: [
        option("good", "Good", "The poster goes to print."),
        option("fix", "Not yet", "Say what to change."),
      ],
    },
    decide: {
      ...base,
      id: "start-day",
      kind: "decide",
      question: "Do we start the second film on Monday?",
      why: "Two people are free next week.",
      options: [
        option("yes", "Yes, Monday", "Work starts and the first cut is ready on Friday.", {
          recommended: true,
        }),
        option("later", "One week later", "The team finishes the page first."),
      ],
    },
    do: {
      ...base,
      id: "plug-drive",
      kind: "do",
      question: "Can you plug the grey drive into the small computer?",
      why: "The backup needs it for about ten minutes.",
      options: [
        option("done", "Done", "The backup starts now."),
        option("cannot", "I cannot today", "The backup asks again tomorrow."),
      ],
    },
    link: {
      ...base,
      id: "page-check",
      kind: "review",
      question: "Does the new page look right?",
      media: [media("link", "page", "The new page")],
      options: [option("good", "Good", "The page stays as it is.")],
    },
  };
  cards.pages = {
    ...base,
    id: "page-and-clips",
    kind: "review",
    question: "Are these two clips good to go out?",
    media: [
      media("link", "page", "Read the words"),
      media("video", "tall-a", "Lantern clip"),
      media("video", "tall-b", "Street clip"),
    ],
    options: [
      option("post", "Send them out", "Both go out this week.", { recommended: true }),
      option("change", "Change something", "Say what to change. You see it again first."),
    ],
  };
  cards.sheet = {
    ...base,
    id: "picture-sheet",
    kind: "review",
    question: "Which of these looks do you like?",
    media: [media("image", "picture", "All the looks"), media("link", "page", "Larger pictures")],
    options: [
      option("numbers", "I'll say the numbers", "Say the numbers you like.", { recommended: true }),
      option("none", "None of these", "A new set comes next week."),
    ],
  };
  cards.four = {
    ...cards.sheet,
    id: "four-pictures",
    question: "Is this new look good?",
    media: ["before", "after", "small", "large"].map((name) =>
      Object.assign(media("image", "picture", `The page, ${name}`), {
        url: `${files}/picture?${name}`,
      }),
    ),
  };
  cards.words = {
    ...base,
    id: "your-words",
    kind: "decide",
    question: "How did you start this film?",
    options: [
      option("tell", "I'll say it now", "Say three sentences. They go on the page.", {
        recommended: true,
      }),
      option("skip", "Skip the page", "The film goes out without it."),
    ],
  };
  cards.small = {
    ...cards.decide,
    id: "small-one",
    question: "Do we keep the old sign?",
    later: true,
  };
  cards.small2 = {
    ...cards.do,
    id: "small-two",
    question: "Can you find the blue key?",
    later: true,
  };
  // Every text at its limit, with long words, in the card that has the most on it.
  const fill = (n, end = "") => {
    const words =
      "Wonderfully straightforward neighbourhood lanterns illuminate extraordinary waterfront celebrations tonight ";
    return (
      words
        .repeat(4)
        .slice(0, n - end.length)
        .trimEnd() + end
    ).padEnd(n, "e");
  };
  cards.longest = {
    ...base,
    id: "longest",
    kind: "review",
    project: fill(40),
    question: `${fill(89).slice(0, 89)}?`,
    why: fill(140),
    ifSkipped: fill(140),
    media: [media("video", "wide-a", "The film")],
    options: [1, 2, 3, 4].map((n) =>
      option(`o${n}`, fill(24), fill(90), n === 1 ? { recommended: true } : {}),
    ),
    seconds: 3600,
  };
  cards.longestPick = {
    ...cards.longest,
    id: "longest-pick",
    kind: "pick",
    media: undefined,
    options: cards.longest.options.map((o, i) => ({
      ...o,
      media: media("video", `${i % 2 ? "tall-b" : "tall-a"}?p=${i}`, "Clip"),
    })),
  };
  cards.broken = {
    ...cards.pickWide,
    id: "broken",
    options: cards.pickWide.options.map((o) => ({
      ...o,
      media: { ...o.media, url: `${files}/missing-${o.key}` },
    })),
  };
  for (const [name, card] of Object.entries(cards)) {
    const reasons = checkCard(JSON.parse(JSON.stringify(card)));
    if (reasons.length)
      throw new Error(`The fixture ${name} fails the gate: ${reasons.join("; ")}`);
  }
  return cards;
}
const day = 86_400_000;
export function fixtureFinished(files, now = Date.now()) {
  const at = (days) => new Date(now - days * day).toISOString();
  return [
    {
      id: "1",
      kind: "answer",
      title: "Which voice reads the story?",
      project: "Paper Lantern",
      at: at(0),
      media: { kind: "audio", url: `${files}/sound-a` },
    },
    {
      id: "2",
      kind: "answer",
      title: "Is this poster right?",
      project: "Paper Lantern",
      at: at(0),
      media: { kind: "image", url: `${files}/picture` },
    },
    {
      id: "3",
      kind: "answer",
      title: "Is the film ready to go out?",
      project: "Tide Table",
      at: at(1),
      media: { kind: "video", url: `${files}/wide-b` },
    },
    {
      id: "4",
      kind: "update",
      title: "The sign-up page is finished and tested on three phones and one very old tablet.",
      project: "Tide Table",
      at: at(3),
    },
    {
      id: "5",
      kind: "session",
      title: "Story voices, second try",
      project: null,
      at: at(2),
      agentId: "00000000-0000-4000-8000-000000000005",
    },
  ];
}
