import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { isAdminDomain, PRIMARY_ORIGIN } from '../../lib/domain';

interface SEOProps {
  title: string;
  description: string;
  image?: string;
  url?: string;
  type?: string;
  noIndex?: boolean;
  keywords?: string;
  jsonLd?: Record<string, any> | Record<string, any>[];
}

export function SEO({
  title,
  description,
  image,
  url,
  type = 'website',
  noIndex = false,
  keywords,
  jsonLd,
}: SEOProps) {
  const { pathname } = useLocation();
  const shouldNoIndex = noIndex || isAdminDomain();

  const normalizedPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  const canonicalUrl = url || `${PRIMARY_ORIGIN}${normalizedPath}`;
  const ogImage = image || `${PRIMARY_ORIGIN}/kesari-tree-gold.png`;

  let fullTitle: string;

  if (
    !title ||
    title === 'Kesari Van Mangoes' ||
    title === 'Kesari Van' ||
    title.toLowerCase().includes('gir kesar mangoes grown in surat')
  ) {
    fullTitle = 'Kesari Van Mangoes';
  } else {
    let clean = title
      .replace(/^Kesari Van\s*[|—–-]\s*/i, '')
      .replace(/\s*[|—–-]\s*Kesari Van.*$/i, '')
      .trim();

    if (clean.includes(' — ')) {
      clean = clean.split(' — ')[0].trim();
    }
    if (clean.startsWith('Contact Kesari Van')) {
      clean = 'Contact';
    }
    if (clean.startsWith('Visit Kesari Van')) {
      clean = 'Visit Orchard';
    }
    if (clean.includes('Frequently Asked Questions')) {
      clean = 'FAQ';
    }
    if (clean.includes('Cancellation & Refund Policy')) {
      clean = 'Refund Policy';
    }
    if (clean.includes('Shipping & Delivery Policy')) {
      clean = 'Shipping Policy';
    }
    if (clean.includes('Admin Portal')) {
      clean = 'Admin Portal';
    }

    fullTitle = `Kesari Van | ${clean}`;
  }

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      {keywords && <meta name="keywords" content={keywords} />}
      <meta
        name="robots"
        content={
          shouldNoIndex
            ? 'noindex, nofollow'
            : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
        }
      />
      {!shouldNoIndex && <link rel="canonical" href={canonicalUrl} />}

      {/* Open Graph */}
      <meta property="og:site_name" content="Kesari Van" />
      <meta property="og:locale" content="en_IN" />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content={type} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:image" content={ogImage} />

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={ogImage} />

      {/* Structured Data */}
      {jsonLd && (
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      )}
    </Helmet>
  );
}

