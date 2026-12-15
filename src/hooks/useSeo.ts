import { useEffect } from 'react';
import { RADIO } from '@/data/site';

// URL oficial em uso (o domínio .com.br ainda não resolve; quando ele
// for apontado, basta trocar aqui e no index.html).
const BASE_URL = 'https://juliocamposmachado.github.io/radio-tatuape-fm-site';

interface SeoOptions {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
  type?: string;
  jsonLd?: Record<string, unknown>;
}

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setLink(rel: string, href: string) {
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function setJsonLd(id: string, data: Record<string, unknown>) {
  let el = document.head.querySelector(`script[data-seo="${id}"]`);
  if (el) el.remove();
  el = document.createElement('script');
  el.setAttribute('type', 'application/ld+json');
  el.setAttribute('data-seo', id);
  el.textContent = JSON.stringify(data);
  document.head.appendChild(el);
}

function removeJsonLd(id: string) {
  const el = document.head.querySelector(`script[data-seo="${id}"]`);
  if (el) el.remove();
}

export function useSeo(opts: SeoOptions) {
  useEffect(() => {
    const title = opts.title || `${RADIO.name} — ${RADIO.slogan}`;
    const description = opts.description || `${RADIO.name}. ${RADIO.genres}. Ouça ao vivo.`;
    const url = opts.url || BASE_URL;
    const image = opts.image || `${BASE_URL}/logo_site_radio_tatuape_fm_.png`;
    const type = opts.type || 'website';

    document.title = title;

    setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:url', url);
    setMeta('property', 'og:type', type);
    setMeta('property', 'og:site_name', RADIO.name);
    setMeta('property', 'og:image', image);
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', image);
    setLink('canonical', url);

    if (opts.jsonLd) {
      setJsonLd('page', opts.jsonLd);
    } else {
      removeJsonLd('page');
    }

    return () => {
      removeJsonLd('page');
    };
  }, [opts.title, opts.description, opts.image, opts.url, opts.type]);
}

export { BASE_URL };
