import Link from "next/link";

export default function AdminNotFound() {
  return (
    <div className="shell grid justify-items-start gap-5 pt-12 pb-24">
      <h1 className="display text-title">That project isn’t here.</h1>
      <p className="max-w-[34rem] text-lead text-muted">
        It was deleted, or the address is wrong.
      </p>
      <Link href="/admin" className="button button-solid">
        All projects
      </Link>
    </div>
  );
}
