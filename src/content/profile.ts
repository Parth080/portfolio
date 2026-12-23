import type { FormName } from "@/studio/forms";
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

/**
 * What I do and what came of it, one scene each. `does` leads, `did` follows, and `figure` stands on the floor
 * under its `label`. No names of products or internal models here.
 */
export const story = [
  {
    shot: "voice",
    does: "I build voices that sound real.",
    did: "Voice cloning at half the GPU cost. Underneath sits my text normalization engine: numbers, dates, units and currencies, verbalized in 60+ languages with 30% fewer mispronunciations.",
    figure: "5×",
    label: "Voice cloning speed-up",
  },
  {
    shot: "lips",
    does: "I make faces match every word.",
    did: "Audio-driven facial synthesis: phonemes become visemes, every 40 ms of sound drives one frame, and temporal consistency holds the face together in between. Trained and benchmarked across 10+ frameworks, with 40% less jitter.",
    figure: "35%",
    label: "Gain in lip-sync fidelity",
  },
  {
    shot: "page",
    does: "I turn documents into data.",
    did: "Detectors segment the layout, transformers read every region, and structured fields come out the other end. OCR and layout intelligence, at production scale.",
    figure: "92%",
    label: "Extraction accuracy in production",
  },
  {
    shot: "doubt",
    does: "I teach models to say “I don’t know.”",
    did: "My research is on hallucination. With SFT, DPO and GRPO I post-trained a small language model to decline instead of guess. Its held-out pass rate rose from 58% to 72%.",
    figure: "89%",
    label: "Unanswerable questions declined, up from 22%",
  },
  {
    shot: "run",
    does: "Then I ship it, and it stays up.",
    did: "Real-time speech services at 99.5% uptime. When a model is too slow or too big, I go down to the GPU: kernel fusion, custom Triton kernels, and 4-bit quantization that fit a 31B model into a third of its memory with no accuracy lost.",
    figure: "64+",
    label: "Concurrent users, first audio in under 300 ms",
  },
] as const;

/** What the scene with the document gets out of it. `from` is the box it stands in, see src/studio/document.ts. */
export const fields = [
  { name: "Invoice", value: "1042", from: "Number" },
  { name: "Due", value: "Mar 31, 2026", from: "Date" },
  { name: "Total", value: "$4,920.00", from: "Total" },
] as const;

/** The same question asked of other kinds of model. */
export const findings = [
  {
    of: "Vision",
    found:
      "Refused 99.7% of templated trick questions, fell for 97% of freely worded ones. It knew phrasing, not charts.",
  },
  {
    of: "Speech",
    found:
      "Noise tuning cut errors by about a third but broke refusal of pure noise. DPO restored it, 19% to 96%.",
  },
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
