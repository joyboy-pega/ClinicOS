import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/tenant";
import { LoginForm } from "@/components/login-form";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <main className="auth-page">
      <section className="auth-story">
        <Link href="/" className="brand" aria-label="ClinicOS home">
          <span className="brand-mark">+</span>
          <span>ClinicOS</span>
        </Link>
        <div className="story-copy">
          <p className="eyebrow">One calmer clinic day</p>
          <h1>Care runs better when everything works together.</h1>
          <p>
            Keep your team, appointments and clinic operations in one secure,
            thoughtfully organized workspace.
          </p>
          <div className="story-points">
            <span>Organized clinic operations</span>
            <span>Built for teams and multiple branches</span>
            <span>Patient information handled with care</span>
          </div>
        </div>
        <p className="auth-footnote">ClinicOS · A clinic management workspace</p>
      </section>
      <section className="auth-panel">
        <LoginForm />
      </section>
    </main>
  );
}
