import { SITE } from "@/config/site";
import { FAQS } from "./landing-page";

/** Describes Nudges to search engines. It repeats only what the page itself says. */
export function StructuredData() {
  const organization = { "@id": `${SITE.url}/#organization` };
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", ...organization, name: SITE.name, url: SITE.url, logo: { "@type": "ImageObject", url: `${SITE.url}/logo.png`, width: 512, height: 512 }, image: `${SITE.url}/logo.png` },
      { "@type": "WebSite", name: SITE.name, url: SITE.url, description: SITE.description, publisher: organization },
      { "@type": "SoftwareApplication", name: SITE.name, url: SITE.url, description: SITE.description, applicationCategory: "BusinessApplication", operatingSystem: "Web", publisher: organization },
      { "@type": "FAQPage", mainEntity: FAQS.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
