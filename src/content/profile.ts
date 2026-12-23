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
    "I’m an AI engineer. I build LLM, speech, video and agent systems that hold up in production.",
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
        did: "Voice cloning at half the GPU cost. Underneath sits my text normalization engine: numbers, dates, units and currencies, verbalized in 60+ languages with 30% fewer mispronunciations.",
        figure: "5×",
        label: "Voice cloning speed-up",
      },
    ],
  },
  {
    shot: "lips",
    does: "I make faces match every word.",
    told: [
      {
        did: "Audio-driven facial synthesis: phonemes become visemes, every 40 ms of sound drives one frame, and temporal consistency holds the face together in between. Trained and benchmarked across 10+ frameworks, with 40% less jitter.",
        figure: "35%",
        label: "Gain in lip-sync fidelity",
      },
    ],
  },
  {
    shot: "page",
    does: "I turn documents into data.",
    told: [
      {
        did: "Detectors segment the layout, transformers read every region, and structured fields come out the other end. OCR and layout intelligence, at production scale.",
        figure: "92%",
        label: "Extraction accuracy in production",
      },
    ],
  },
  {
    shot: "research",
    does: "I research why models fail.",
    told: [
      {
        topic: "Hallucination",
        did: "Models would rather guess than pass. SFT, DPO and GRPO taught a 1.7B LLM to decline, and balanced preference pairs cut its false refusals by two thirds.",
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
        did: "Ask about a year the chart doesn’t show, and a vision-language model makes up a value. Tuned with QLoRA it says so instead, even where the wording gives nothing away.",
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
        did: "LoRA tuning cut character errors by 27 to 48% across three languages, but broke the refusal of pure noise. DPO brought that back to 96%.",
        figure: "0 dB",
        label: "Recognition in noise as loud as the voice",
        form: "hearing",
        asks: [
          { ask: "Listening…", says: "Next stop, please" },
          { ask: "Listening…", says: "Only noise", pass: "shake" },
        ],
      },
      {
        topic: "Retrieval",
        did: "People don’t type the way documents are written. An embedding model, tuned contrastively on hard negatives, finds the match across scripts and spellings.",
        figure: "<15 ms",
        label: "Per semantic search on a laptop, in 274 MB",
        form: "matches",
        asks: [
          { ask: "adress chnge", says: "Change of address" },
          { ask: "cant log in", says: "Reset a password" },
        ],
      },
      {
        topic: "Inference",
        did: "The fastest engine for one user isn’t the fastest for a crowd. Over 5,013 requests vLLM won alone, and SGLang kept p95 latency three times lower in bursts.",
        figure: "3×",
        label: "Shorter tail latency in bursts, on the same GPU",
        form: "queues",
        asks: [
          { ask: "1 user", says: "Both fast" },
          { ask: "A crowd", says: "3× apart" },
        ],
      },
    ],
  },
  {
    shot: "run",
    does: "Then I ship it, and it stays up.",
    told: [
      {
        did: "Real-time speech at 99.5% uptime, on a GPU stack with kernel fusion, custom Triton kernels and continuous batching. My 4-bit quantization fits a 31B model into a third of its memory at the same overall accuracy.",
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
        how: "Trained, fine-tuned and evaluated models across 10+ frameworks: 35% higher fidelity, 40% less temporal jitter.",
        sign: "35% closer",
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
        how: "Real-time tool calling across 8+ multimodal tools: 45% less manual work, in features millions of people use.",
        sign: "8+ tools",
        form: "tools",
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
        how: "20+ ComfyUI workflows that cut turnaround by 60%, with LoRA compositing over 1,000+ synthetic renders.",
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
        what: "Data",
        how: "5,000+ synthetic training samples, rendered in Blender.",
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
        what: "Serverless",
        how: "Real-time dashboards on Amplify, Lambda, DynamoDB and S3, at 500+ transactions a day.",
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
        how: "Real-time person re-identification and anomaly detection for safety procedures: 90% accuracy in under 200 ms.",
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
        how: "Support chatbots that halved the time to resolve a query.",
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
        how: "Social media workflows orchestrated with LangChain.",
        sign: "On its own",
        form: "chain",
      },
    ],
  },
];

/** What I build with. `how` says what I do with it. */
export const skills: { group: string; how: string; items: string[] }[] = [
  {
    group: "LLMs and post-training",
    how: "Fine-tune, align, and prove it on held-out data.",
    items: [
      "PyTorch",
      "Transformers",
      "PEFT",
      "LoRA",
      "QLoRA",
      "SFT",
      "DPO",
      "GRPO",
      "Reward design",
      "Data curation",
    ],
  },
  {
    group: "GPU and inference",
    how: "Lower latency, less memory, the same answers.",
    items: [
      "CUDA",
      "Triton",
      "Kernel fusion",
      "vLLM",
      "SGLang",
      "TensorRT",
      "NVFP4",
      "GPTQ",
      "KV cache",
      "LLM Compressor",
      "Batch-invariant decoding",
    ],
  },
  {
    group: "Speech",
    how: "From raw text to a voice that streams.",
    items: [
      "Voice cloning",
      "Text to speech",
      "Text normalization",
      "Speech recognition",
      "Whisper",
      "ICU",
      "LiveKit",
      "Pipecat",
      "WebRTC",
    ],
  },
  {
    group: "Vision and video",
    how: "Generate it, animate it, measure it.",
    items: [
      "Lip-sync",
      "Diffusion",
      "GANs",
      "UNet",
      "Vision-language models",
      "Compositing",
      "ComfyUI",
      "Blender",
    ],
  },
  {
    group: "Document AI",
    how: "Any layout in, structured fields out.",
    items: [
      "OCR",
      "Layout detection",
      "YOLO",
      "PaddleOCR",
      "Chart QA",
      "Field extraction",
    ],
  },
  {
    group: "Agents and retrieval",
    how: "Tools called in real time, answers with sources.",
    items: [
      "Tool calling",
      "MCP",
      "Multi-agent systems",
      "RAG",
      "LangChain",
      "CrewAI",
      "Pinecone",
      "FAISS",
      "ChromaDB",
    ],
  },
  {
    group: "Evaluation",
    how: "No claim without a test that could have failed.",
    items: [
      "Benchmark design",
      "Contamination filters",
      "Bootstrap intervals",
      "Leakage audits",
      "Ablations",
      "Regression suites",
      "Load testing",
    ],
  },
  {
    group: "Platform",
    how: "What it takes to put all of that in front of people.",
    items: [
      "Python",
      "Go",
      "C++",
      "TypeScript",
      "React",
      "Next.js",
      "Node.js",
      "Docker",
      "Modal",
      "AWS",
      "GCP",
      "PostgreSQL",
      "MongoDB",
      "Redis",
    ],
  },
];
