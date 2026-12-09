// Gestructureerde gegevens voor Google (eigenaar 8 dec 2026: "seo sterker maken zodat er verkopen gedaan worden").
// Alleen feiten die ook op de site staan: naam, site, mail, prijzen excl. btw. Geen telefoon, geen adres, geen beoordelingen.
const tekst = (h) => String(h).replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

export function metSeo(b, alle, PAKKETTEN) {
  const site = "https://" + b.domain;
  const organisatie = { "@type": "Organization", "@id": site + "/#organisatie", name: b.name, url: site + "/", email: b.email,
    logo: site + "/favicon.svg", description: "Websites en teksten voor zelfstandigen en kleine bedrijven in België.", areaServed: { "@type": "Country", name: "België" } };
  const dienst = { "@type": "Service", "@id": site + "/#websites", serviceType: "Website laten maken", name: "Websites voor zelfstandigen en kleine bedrijven",
    provider: { "@id": site + "/#organisatie" }, areaServed: { "@type": "Country", name: "België" },
    offers: PAKKETTEN.map((p) => ({ "@type": "Offer", name: "Website " + p.naam, description: p.paginas, price: String(p.prijs), priceCurrency: "EUR",
      priceSpecification: { "@type": "UnitPriceSpecification", price: String(p.prijs), priceCurrency: "EUR", valueAddedTaxIncluded: false },
      url: `${site}/bestellen?pakket=${p.id}`, availability: "https://schema.org/InStock" })) };
  const zet = (route, data) => { if (alle[route]) alle[route] = { ...alle[route], jsonld: { "@context": "https://schema.org", "@graph": data } }; };
  zet("/", [organisatie, { "@type": "WebSite", "@id": site + "/#site", name: b.name, url: site + "/", publisher: { "@id": site + "/#organisatie" }, inLanguage: "nl-BE" }, dienst]);
  zet("/websites", [organisatie, dienst]);
  // FAQ: uit de vragen zoals ze op de pagina staan, zodat tekst en gegevens nooit uit elkaar lopen.
  if (alle["/vragen"]) {
    const paren = [...alle["/vragen"].body.matchAll(/<summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p>/g)].map(([, q, a]) => ({ "@type": "Question", name: tekst(q), acceptedAnswer: { "@type": "Answer", text: tekst(a) } }));
    if (paren.length) zet("/vragen", [{ "@type": "FAQPage", mainEntity: paren }]);
  }
  return alle;
}
