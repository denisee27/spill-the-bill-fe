import { Link, useSearchParams } from 'react-router-dom';
import { Seo } from '../../shared/components/SEO';
import { Download } from 'lucide-react';
import { OPERATOR, PRIVACY_PATH, SITE_DOMAIN, SUPPORT_EMAIL, TERMS_PATH, TERMS_VERSION } from './meta';

const CONSUMER_HELP = 'https://ditjenpktn.kemendag.go.id/secara-berkala/ditpk/tcpk';

const asText = (p) => (Array.isArray(p) ? p.map((x) => `• ${x}`).join('\n') : p);

/** Renders a bilingual legal document (Terms or Privacy) with a language switch and a .txt download. */
export function LegalPage({ doc, slug, path, description }) {
  const [params, setParams] = useSearchParams();
  const language = params.get('lang') === 'id' ? 'id' : 'en';
  const copy = doc[language];
  const downloadText = [
    copy.title,
    `${OPERATOR} · ${SITE_DOMAIN} · ${copy.versionLabel} ${TERMS_VERSION}`,
    copy.intro,
    ...copy.sections.map(([title, ...paragraphs]) => [title, ...paragraphs.map(asText)].join('\n\n')),
    `${copy.supportLabel}\n${SUPPORT_EMAIL}`,
    copy.languageNote,
  ].join('\n\n');

  return (
    <div className="page max-w-3xl" lang={language}>
      <Seo title={`${copy.title} · Spill the Bill`} description={description} path={path} />
      <header className="mb-8 space-y-4">
        <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">{copy.title}</h1>
        <p className="max-w-prose text-dark-700">{copy.intro}</p>
        <p className="text-sm text-dark-600">{copy.versionLabel} {TERMS_VERSION} · {OPERATOR}</p>
        <div className="flex flex-wrap items-center gap-3">
          {Object.entries({ en: 'English', id: 'Bahasa Indonesia' }).map(([code, label]) => (
            <button key={code} type="button" lang={code} aria-pressed={language === code}
              className={`btn btn-sm ${language === code ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setParams(code === 'en' ? {} : { lang: code }, { replace: true })}>
              {label}
            </button>
          ))}
          <a className="btn btn-sm btn-ghost" download={`spill-the-bill-${slug}-${TERMS_VERSION}-${language}.txt`}
            href={`data:text/plain;charset=utf-8,${encodeURIComponent(downloadText)}`}>
            <Download size={16} aria-hidden="true" /> {copy.downloadLabel}
          </a>
        </div>
      </header>

      <article className="card space-y-7 p-5 sm:p-8">
        {copy.sections.map(([title, ...paragraphs]) => (
          <section className="space-y-2" key={title}>
            <h2 className="font-display text-xl font-extrabold">{title}</h2>
            {paragraphs.map((p, i) => (Array.isArray(p) ? (
              <ul key={i} className="list-disc space-y-1.5 pl-5 text-sm leading-7 text-dark-700 sm:text-base">
                {p.map((item) => <li key={item}>{item}</li>)}
              </ul>
            ) : (
              <p className="text-sm leading-7 text-dark-700 sm:text-base" key={i}>{p}</p>
            )))}
          </section>
        ))}
        <p className="text-sm italic text-dark-600">{copy.languageNote}</p>
        <address className="space-y-2 border-t border-dark-200 pt-4 text-sm not-italic">
          <p className="font-bold">{OPERATOR}</p>
          <a className="block break-all font-bold underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
          {copy.consumerLabel && <a className="block font-bold underline" href={CONSUMER_HELP} rel="noopener noreferrer" target="_blank">{copy.consumerLabel}</a>}
          <p className="flex flex-wrap gap-4 pt-2">
            <Link className="font-bold underline" to={TERMS_PATH}>Terms &amp; Conditions</Link>
            <Link className="font-bold underline" to={PRIVACY_PATH}>Privacy Policy</Link>
          </p>
        </address>
      </article>
    </div>
  );
}

export default LegalPage;
