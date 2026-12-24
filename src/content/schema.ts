/** JSON-LD builders. Every block describes something visible on its page. */
import { BRAND, SITE_URL, SUPPORT_EMAIL } from '@/config/brand.mjs';
import { PRO_ANNUAL_USD, PRO_MONTHLY_USD } from '@/lib/planConfig';

export interface Crumb { name: string; path: string }
export interface Faq { q: string; a: string }

const context = 'https://schema.org';

export function breadcrumbLd(crumbs: Crumb[]) {
  return {
    '@context': context,
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Home', path: '/' }, ...crumbs].map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: `${SITE_URL}${c.path}`,
    })),
  };
}

export function faqLd(items: Faq[]) {
  return {
    '@context': context,
    '@type': 'FAQPage',
    mainEntity: items.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
}

export function collectionLd(name: string, path: string, items: Crumb[]) {
  return {
    '@context': context,
    '@type': 'CollectionPage',
    name,
    url: `${SITE_URL}${path}`,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: items.map((item, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: item.name,
        url: `${SITE_URL}${item.path}`,
      })),
    },
  };
}

/** Home page only. Prices come from planConfig; no ratings, because there are none. */
export function siteLd() {
  const offer = (name: string, price: number) => ({ '@type': 'Offer', name, price: String(price), priceCurrency: 'USD', url: `${SITE_URL}/pricing` });
  const subscription = (name: string, price: number, unitCode: string) => ({
    ...offer(name, price),
    priceSpecification: { '@type': 'UnitPriceSpecification', price: String(price), priceCurrency: 'USD', referenceQuantity: { '@type': 'QuantitativeValue', value: '1', unitCode } },
  });
  return [
    { '@context': context, '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: BRAND, alternateName: ['Ramp Cut', 'RampCut'], url: `${SITE_URL}/`, publisher: { '@id': `${SITE_URL}/#organization` } },
    {
      '@context': context,
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: BRAND,
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/icons/icon-512.png`,
      contactPoint: { '@type': 'ContactPoint', email: SUPPORT_EMAIL, contactType: 'customer support', availableLanguage: 'English' },
    },
    {
      '@context': context,
      '@type': 'WebApplication',
      '@id': `${SITE_URL}/#app`,
      name: BRAND,
      url: `${SITE_URL}/`,
      description: 'Speed ramp video editor that runs in the browser. Draw a speed curve on a clip, preview it and export an MP4. Video is processed on your device.',
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Windows, macOS, Linux, ChromeOS',
      browserRequirements: 'Requires a current version of Chrome, Edge or Firefox',
      publisher: { '@id': `${SITE_URL}/#organization` },
      offers: [offer('Free', 0), subscription('Pro monthly', PRO_MONTHLY_USD, 'MON'), subscription('Pro yearly', PRO_ANNUAL_USD, 'ANN')],
    },
  ];
}
