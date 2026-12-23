import type { FormName } from "@/studio/forms";
import type { ShotName } from "@/studio/shots";
import type { Topic } from "@/studio/stage";

/** Everything on the page that is about me. Projects live in the database instead. */

export const profile = {
  name: "Parth Abhang",
  role: "AI engineer",
  location: "Bangalore, India",
  email: "abhangparth@gmail.com",
  github: "https://github.com/Parth080",
  linkedin: "https://www.linkedin.com/in/parth-abhang",
  resume: "/parth-abhang-resume.pdf",
  headline:
    "I’m an AI engineer. I train LLM, speech and video models, build agents around them, and keep it all fast in production.",
  description:
    "Parth Abhang, AI engineer in Bangalore. LLM post-training and evaluation, text-to-speech, lip-sync, document AI, agents and GPU inference, in production.",
} as const;

/** What came of something: a few sentences, and the `figure` that stands on the floor under its `label`. */
type Result = { did: string; figure: string; label: string };
/** One of the things I research. `form` is what the ring of lights around the robot shows, `asks` what is on its display. */
type Study = Result & Topic & { topic: string };
type Scene = {
  shot: ShotName;
  does: string;
  told: readonly (Result | Study)[];
};

/**
 * What I do and what came of it, one scene each. `does` leads, and what is `told` follows. No names of products or
 * internal models here.
 */
export const story: readonly Scene[] = [
  {
    shot: "voice",
    does: "I build voices that sound real.",
    told: [
      {
        did: "My text normalization engine verbalizes numbers, dates, units and currencies in 60+ languages, with 30% fewer mispronunciations.",
        figure: "5×",
        label: "Faster voice cloning, at half the GPU cost",
      },
    ],
  },
  {
    shot: "lips",
    does: "I make faces match every word.",
    told: [
      {
        did: "I train models that make lips follow a voice. Every sound gets the right mouth shape, 25 times a second, and the face stays steady, with 40% less jitter.",
        figure: "35%",
        label: "Better match between lips and voice",
      },
    ],
  },
  {
    shot: "page",
    does: "I turn documents into data.",
    told: [
      {
        did: "Layout detectors segment the page, transformers read every region, and structured fields come out. OCR and layout intelligence, at production scale.",
        figure: "92%",
        label: "Extraction accuracy in production",
      },
    ],
  },
  {
    shot: "research",
    does: "I found out why models fail.",
    told: [
      {
        topic: "Hallucination",
        did: "Language models would rather guess than admit they don’t know. I fine-tuned one with SFT, DPO and GRPO until it learned to say so.",
        figure: "89%",
        label: "Unanswerable questions declined, up from 22%",
        form: "guesses",
        asks: [
          { ask: "Next week’s lottery?", says: "I don’t know", pass: "shrug" },
          { ask: "7 × 8?", says: "56" },
          { ask: "What am I thinking?", says: "I don’t know", pass: "shrug" },
          { ask: "Capital of Peru?", says: "Lima" },
        ],
      },
      {
        topic: "Vision",
        did: "Ask about a year the chart doesn’t show, and a vision model may make up a value. I tuned one with QLoRA, and now it says the year is missing.",
        figure: "<1%",
        label: "Made-up values for missing years, down from 46%",
        form: "years",
        asks: [
          { ask: "Sales in 2019?", says: "Not in the chart", pass: "shake" },
          { ask: "The best year?", says: "2018" },
        ],
      },
      {
        topic: "Speech",
        did: "I trained a speech recognizer with LoRA to listen through noise as loud as the voice itself. It makes 27 to 48% fewer errors in three languages.",
        figure: "48%",
        label: "Fewer errors in heavy noise, at best",
        form: "hearing",
        asks: [
          { ask: "Listening…", says: "Next stop, please" },
          { ask: "Listening…", says: "Only noise", pass: "shake" },
        ],
      },
      {
        topic: "Retrieval",
        did: "People don’t type the way documents are written. I trained an embedding model that finds the right page anyway, across alphabets and spellings.",
        figure: "<15 ms",
        label: "Per search, on a laptop",
        form: "matches",
        asks: [
          { ask: "adress chnge", says: "Change of address" },
          { ask: "cant log in", says: "Reset a password" },
        ],
      },
      {
        topic: "Inference",
        did: "The fastest engine for one user isn’t the fastest for a crowd. I sent 5,013 requests through each: vLLM won alone, SGLang won under load.",
        figure: "3×",
        label: "Shorter waits under load, on the same GPU",
        form: "queues",
        asks: [
          { ask: "1 user", says: "Both fast" },
          { ask: "A crowd", says: "3× apart" },
        ],
      },
      {
        topic: "Now",
        did: "More studies are running: an agent that reads a whole codebase and points to the exact line, and search for even more ways to type the same thing.",
        figure: "5+",
        label: "Studies so far, and counting",
        form: "runs",
        asks: [
          { ask: "What’s next?", says: "Code search" },
          { ask: "Done yet?", says: "Still running", pass: "shake" },
        ],
      },
    ],
  },
  {
    shot: "run",
    does: "Then I ship it, and it stays up.",
    told: [
      {
        did: "Streaming speech on a GPU stack with kernel fusion, custom Triton kernels and continuous batching. Live voice backends at 99.5% uptime.",
        figure: "64+",
        label: "Concurrent users, first audio in under 300 ms",
      },
    ],
  },
];

/** The topics I research, for the scene that goes through them. */
export const studies = story.flatMap(({ told }) =>
  told.filter((one): one is Study => "topic" in one),
);

/** What the scene with the document gets out of it. `from` is the box it stands in, see src/studio/document.ts. */
export const fields = [
  { name: "Invoice", value: "1042", from: "Number" },
  { name: "Due", value: "Mar 31, 2026", from: "Date" },
  { name: "Total", value: "$4,920.00", from: "Total" },
] as const;

export type Role = {
  /** Its address on the page. */
  id: string;
  company: string;
  /** Its name in the list of places, where there is more than one at a company. */
  short?: string;
  title: string;
  when: string;
  /** When it began, over its door. */
  since: string;
  where: string;
  /** `sign` is what the robot shows about it, and `form` is what the light around it draws. */
  did: { what: string; how: string; sign: string; form: FormName }[];
};

/** Where I built it, the latest first. */
export const roles: Role[] = [
  {
    id: "flam",
    company: "Flam",
    title: "Junior AI Engineer",
    when: "Jun 2026 to now",
    since: "Jun 2026",
    where: "Bangalore, India",
    did: [
      {
        what: "Speech",
        how: "Built the text normalization engine behind all in-house speech: 60+ languages, 30% fewer mispronunciations.",
        sign: "60+ languages",
        form: "speech",
      },
      {
        what: "Voice cloning",
        how: "Re-architected the pipeline end to end: 5× faster inference, 2× evaluation scores, half the GPU cost.",
        sign: "5× faster",
        form: "cloning",
      },
      {
        what: "Lip-sync",
        how: "Trained, fine-tuned and evaluated models across 10+ frameworks: 35% better sync, 40% less jitter.",
        sign: "35% better sync",
        form: "film",
      },
      {
        what: "LLMs",
        how: "Benchmarked models in 20+ languages. The results steered data curation and model choice for 15+ releases.",
        sign: "20+ languages",
        form: "scores",
      },
      {
        what: "Agents",
        how: "Real-time tool calling across 8+ multimodal tools: 45% less manual work, and 6+ proofs of concept shipped.",
        sign: "8+ tools",
        form: "tools",
      },
      {
        what: "Products",
        how: "Turned diffusion and transformer research into features that millions of people use.",
        sign: "Millions use it",
        form: "reach",
      },
    ],
  },
  {
    id: "flam-intern",
    company: "Flam",
    short: "Flam, intern",
    title: "AI Engineer Intern",
    when: "Aug 2025 to May 2026",
    since: "Aug 2025",
    where: "Bangalore, India",
    did: [
      {
        what: "Generative media",
        how: "12+ pipelines for image, video and speech with GANs, diffusion models and UNets.",
        sign: "12+ pipelines",
        form: "noise",
      },
      {
        what: "Production",
        how: "20+ ComfyUI workflows that cut turnaround by 60%, so that creatives go out the same day.",
        sign: "60% faster",
        form: "graph",
      },
      {
        what: "Document AI",
        how: "OCR and layout detection with YOLO and transformers: 92% extraction accuracy at production scale.",
        sign: "92% accurate",
        form: "pages",
      },
      {
        what: "Real-time voice",
        how: "Python and Go microservices that hold 100+ concurrent sessions at 99.5% uptime.",
        sign: "100+ live",
        form: "sessions",
      },
      {
        what: "Synthetic data",
        how: "5,000+ training samples rendered in Blender, and LoRA models for photorealistic compositing.",
        sign: "5,000+ samples",
        form: "samples",
      },
    ],
  },
  {
    id: "openlynks",
    company: "OpenLynks",
    title: "Software Engineer, AI Product Development",
    when: "Apr 2025",
    since: "Apr 2025",
    where: "Hybrid",
    did: [
      {
        what: "Multi-agent system",
        how: "A supply-chain platform on Bedrock and SageMaker that automated 70% of manual order tracking.",
        sign: "70% automated",
        form: "network",
      },
      {
        what: "Dashboards",
        how: "Streamlit and React on Amplify, Lambda, DynamoDB and S3, serving 500+ transactions a day.",
        sign: "500+ a day",
        form: "charts",
      },
    ],
  },
  {
    id: "supervaisor",
    company: "Supervaisor.ai",
    title: "Full Stack AI Intern",
    when: "Apr 2025",
    since: "Apr 2025",
    where: "Remote",
    did: [
      {
        what: "Computer vision",
        how: "Person re-identification and anomaly detection in real time: 90% accuracy in under 200 ms.",
        sign: "Under 200 ms",
        form: "tracking",
      },
      {
        what: "Vector search",
        how: "Document verification over 10,000+ embeddings with Pinecone, FAISS and ChromaDB.",
        sign: "10,000+ vectors",
        form: "vectors",
      },
    ],
  },
  {
    id: "the-squirrel",
    company: "The Squirrel",
    title: "Front-End Developer and GenAI Engineer",
    when: "Jan 2025",
    since: "Jan 2025",
    where: "Remote",
    did: [
      {
        what: "RAG",
        how: "Enterprise support chatbots that halved the time to resolve a query.",
        sign: "Half the time",
        form: "library",
      },
      {
        what: "Platform",
        how: "A crowdfunding site in Next.js and React, built for 1,000+ concurrent users.",
        sign: "1,000+ users",
        form: "funding",
      },
      {
        what: "Automation",
        how: "A social media tool that runs its workflows on LangChain.",
        sign: "On its own",
        form: "chain",
      },
    ],
  },
];

/**
 * What I build with: only things that can be installed, called or deployed. What I do with them is in the scenes.
 * `how` is one thing that came of each group.
 */
export const skills: { group: string; how: string; items: string[] }[] = [
  {
    group: "Training",
    how: "SFT, DPO and GRPO with LoRA and QLoRA, on language, vision and speech models.",
    items: [
      "PyTorch",
      "Transformers",
      "TRL",
      "PEFT",
      "bitsandbytes",
      "TensorFlow",
      "scikit-learn",
    ],
  },
  {
    group: "Inference",
    how: "A 31B model in 4-bit: a third of the memory, the same overall accuracy.",
    items: [
      "vLLM",
      "SGLang",
      "ONNX Runtime",
      "LLM Compressor",
      "GPTQ",
      "BentoML",
      "Modal",
    ],
  },
  {
    group: "Media",
    how: "20+ ComfyUI workflows in production, 100+ live sessions at 99.5% uptime.",
    items: [
      "ComfyUI",
      "YOLO",
      "PaddleOCR",
      "Blender",
      "Whisper",
      "LiveKit",
      "Pipecat",
    ],
  },
  {
    group: "Agents",
    how: "Real-time tool calling across 8+ multimodal tools, vector pipelines for 10,000+ embeddings.",
    items: [
      "LangChain",
      "CrewAI",
      "MCP",
      "Bedrock",
      "Pinecone",
      "FAISS",
      "ChromaDB",
    ],
  },
  {
    group: "Code",
    how: "Python and Go microservices, and a web platform for 1,000+ concurrent users.",
    items: [
      "Python",
      "Go",
      "C++",
      "TypeScript",
      "FastAPI",
      "React",
      "Next.js",
      "Node.js",
    ],
  },
  {
    group: "Cloud",
    how: "Dashboards on Amplify, Lambda and DynamoDB, serving 500+ transactions a day.",
    items: [
      "AWS",
      "SageMaker",
      "DynamoDB",
      "GCP",
      "Docker",
      "GitHub Actions",
      "PostgreSQL",
      "MongoDB",
    ],
  },
];
