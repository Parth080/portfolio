import { Copy } from "@/components/copy";
import { profile } from "@/content/profile";
import { ContactForm } from "./contact-form";

/** The robot shows what `data-say` says while the pointer is on it. */
export function Contact() {
  return (
    <section id="contact" data-shot="contact" className="contact shell">
      <div>
        <h2 className="display text-display">Let’s talk.</h2>
        <p className="mt-5 max-w-[27rem] text-lead">
          Hiring, or building something with models at its core? Write or call.
          I’m in {profile.location}.
        </p>
        <ul className="reach">
          <li className="reach-way">
            <a
              href={`mailto:${profile.email}`}
              className="reach-link"
              data-say="Write me"
            >
              {profile.email}
            </a>
            <Copy text={profile.email} what="email address" />
          </li>
          <li className="reach-way">
            <a
              href={`tel:${profile.phone.replaceAll(" ", "")}`}
              className="reach-link"
              data-say="Call me"
            >
              {profile.phone}
            </a>
            <Copy text={profile.phone} what="phone number" />
          </li>
        </ul>
        <p className="elsewhere">
          My career is on{" "}
          <a href={profile.linkedin} className="reach-link" data-say="LinkedIn">
            LinkedIn
          </a>
          , my code is on{" "}
          <a href={profile.github} className="reach-link" data-say="GitHub">
            GitHub
          </a>
          , and my{" "}
          <a
            href={profile.resume}
            download
            className="reach-link"
            data-say="Résumé"
          >
            résumé
          </a>{" "}
          is yours to keep.
        </p>
      </div>
      <div className="contact-form" data-behind="">
        <ContactForm />
      </div>
    </section>
  );
}
