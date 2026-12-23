/** Everything on the page that comes from the résumé. Projects live in the database instead. */

export const profile = {
  name: "Parth Abhang",
  role: "AI engineer",
  location: "Bangalore, India",
  email: "abhangparth@gmail.com",
  github: "https://github.com/Parth0124",
  linkedin: "https://www.linkedin.com/in/parth-abhang",
  resume: "/parth-abhang-resume.pdf",
  headline:
    "I’m an AI engineer. I build speech, video and agents that hold up in production.",
  description:
    "Parth Abhang, AI engineer in Bangalore. Builds speech, lip-sync, multilingual text-to-speech and agent systems that run in production.",
} as const;

/**
 * What I do and what came of it, one sentence per stop of the camera. `does` leads, `did` follows, and
 * `figure` stands on the floor beside it. Every figure on this page is from the résumé.
 */
export const story = [
  {
    shot: "clone",
    does: "I build voices that sound real.",
    did: "At Flam I rebuilt the voice cloning pipeline from end to end. It now runs five times faster at half the GPU cost, and its evaluation scores doubled.",
    figure: "5×",
  },
  {
    shot: "lips",
    does: "I make faces match every word.",
    did: "I trained and measured lip-sync models across 10+ open-source frameworks until the mouth fit the voice: 35% better fidelity, 40% less jitter.",
    figure: "35%",
  },
  {
    shot: "read",
    does: "I teach AI to read anything aloud.",
    did: "Prices, dates and units trip speech models up. My engine turns them into words in 60+ languages. It cut errors by 30%, and everything Flam’s own speech model says now goes through it.",
    figure: "60+",
  },
  {
    shot: "test",
    does: "I find the gaps before users do.",
    did: "I tested language models in 20+ languages. What I found shaped the training data and the choice of model behind 15+ releases.",
    figure: "20+",
  },
  {
    shot: "run",
    does: "Then I ship it, and it stays up.",
    did: "Voice services that hold 100+ live sessions at 99.5% uptime, agents that call 8+ tools in real time, and 12+ pipelines for image, video and speech.",
    figure: "99.5%",
  },
] as const;

/** Where and when. `did` only adds what the story leaves out. */
export type Role = {
  company: string;
  title: string;
  when: string;
  where: string;
  did: string;
};

export const roles: Role[] = [
  {
    company: "Flam",
    title: "Junior AI Engineer",
    when: "Jun 2026 to now",
    where: "Bangalore, India",
    did: "Speech, lip-sync, model evaluation and agents, turned into features that millions of people use. Most of what you just scrolled through.",
  },
  {
    company: "Flam",
    title: "AI Engineer Intern",
    when: "Aug 2025 to May 2026",
    where: "Bangalore, India",
    did: "Generation pipelines and ComfyUI workflows that cut turnaround by 60%, models that read documents at 92% accuracy, and 5,000+ synthetic training samples made in Blender.",
  },
  {
    company: "OpenLynks",
    title: "Software Engineer, AI Product Development",
    when: "Apr 2025",
    where: "Hybrid",
    did: "A multi-agent supply-chain platform on AWS that automated 70% of manual order tracking, at 500+ transactions a day.",
  },
  {
    company: "Supervaisor.ai",
    title: "Full Stack AI Intern",
    when: "Apr 2025",
    where: "Remote",
    did: "Cameras that recognise the same person again and notice when a procedure isn’t followed, at 90% accuracy in under 200 ms. Vector search over 10,000+ embeddings to verify documents.",
  },
  {
    company: "The Squirrel",
    title: "Front-End Developer and GenAI Engineer",
    when: "Jan 2025",
    where: "Remote",
    did: "Support chatbots that halved the time to resolve a query, and a crowdfunding site built for 1,000+ users at once.",
  },
];

export const skills: { group: string; items: string[] }[] = [
  {
    group: "Models",
    items: [
      "PyTorch",
      "TensorFlow",
      "Hugging Face",
      "Diffusion",
      "GANs",
      "LoRA",
      "Whisper",
      "ComfyUI",
      "Scikit-learn",
    ],
  },
  {
    group: "Applied AI",
    items: [
      "Voice cloning",
      "TTS",
      "Computer vision",
      "OCR",
      "RAG",
      "LangChain",
      "CrewAI",
      "BentoML",
    ],
  },
  {
    group: "Languages",
    items: ["Python", "TypeScript", "JavaScript", "C++", "C", "Solidity"],
  },
  {
    group: "Web",
    items: ["React", "Next.js", "Node.js", "Express", "Tailwind CSS"],
  },
  {
    group: "Cloud",
    items: ["AWS Bedrock", "SageMaker", "Lambda", "S3", "GCP", "Docker"],
  },
  {
    group: "Data",
    items: [
      "PostgreSQL",
      "MongoDB",
      "MySQL",
      "Firebase",
      "Pinecone",
      "FAISS",
      "ChromaDB",
    ],
  },
];

export const education = {
  school: "Indian Institute of Information Technology Dharwad",
  award: "B.Tech, Computer Science and Engineering",
  when: "2022 to 2026",
} as const;
