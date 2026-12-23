import { CopyEmail } from "@/components/copy-email";
import { DownIcon, GitHubIcon, OutIcon } from "@/components/icons";
import { profile } from "@/content/profile";
import { ContactForm } from "./contact-form";

export function Contact() {
  return (
    <section id="contact" data-shot="contact" className="contact shell">
      <div>
        <h2 className="display text-display">Let’s talk.</h2>
        <p className="mt-5 max-w-[27rem] text-lead">
          Hiring, or building something with models at its core? Write to me and
          I’ll reply by email. I’m in {profile.location}.
        </p>
        <p className="mt-8 text-heading break-words">
          <a
            href={`mailto:${profile.email}`}
            className="underline decoration-1 underline-offset-6"
          >
            {profile.email}
          </a>
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <CopyEmail email={profile.email} />
          <a href={profile.linkedin} className="button button-line">
            <OutIcon />
            LinkedIn
          </a>
          <a href={profile.github} className="button button-line">
            <GitHubIcon />
            GitHub
          </a>
          <a href={profile.resume} download className="button button-line">
            <DownIcon />
            Résumé
          </a>
        </div>
      </div>
      <div className="contact-form" data-behind="">
        <ContactForm />
      </div>
    </section>
  );
}
