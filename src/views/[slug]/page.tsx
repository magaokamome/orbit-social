import { Navigate } from "react-router-dom";
import { useParams } from "@/lib/router";
import { ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { LEGAL_PAGES, LEGAL_UPDATED } from "@/lib/legal";

export default function LegalPage() {
  const { slug = "" } = useParams<{ slug: string }>();
  const page = LEGAL_PAGES[slug];
  if (!page) return <Navigate to="/" replace />;

  return (
    <>
      <PageHeader title={page.title} back="/" />
      <article className="px-5 py-6 sm:px-6">
        <h2 className="text-3xl font-extrabold tracking-tight">{page.title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">最終更新日：{LEGAL_UPDATED}</p>
        <div className="mt-6 space-y-6">
          {page.sections.map(([heading, body]) => (
            <section key={heading}>
              <h3 className="text-lg font-bold tracking-tight">{heading}</h3>
              <p className="mt-1.5 leading-relaxed text-foreground/90">{body}</p>
            </section>
          ))}
        </div>
        <a
          href="https://github.com/magaokamome/orbit-social/issues"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-8 inline-flex items-center gap-1.5 text-sm font-semibold text-link hover:underline"
        >
          問い合わせ・改善要望（GitHub Issues）
          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
      </article>
    </>
  );
}
