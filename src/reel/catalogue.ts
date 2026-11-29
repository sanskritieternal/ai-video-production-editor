import { decodeEntities } from './siteFacts.ts';
import type { AdScriptInput } from './adScript.ts';

/**
 * Reel Maker phase 2: a store catalogue (a product feed) read into products, one ad per product.
 * Reads a CSV export (Shopify, WooCommerce, a plain sheet) or an XML feed (Google Merchant RSS, Atom). Everything stays as the feed says it:
 * the price is the feed's own text, and it is the only price an ad may mention.
 */

export type Product = {
  id: string;
  title: string;
  description: string;
  /** The feed's own price text ("19.99 USD", "$19.99"), or empty. */
  price: string;
  brand: string;
  link: string;
  imageUrl: string;
};

export const MAX_PRODUCTS = 200;

/** Ids must be unique inside one batch: a repeated id gets -2, -3, ... */
const uniqueIds = (products: Product[]): Product[] => {
  const seen = new Map<string, number>();
  return products.map((product) => { const n = (seen.get(product.id) ?? 0) + 1; seen.set(product.id, n); return n === 1 ? product : { ...product, id: `${product.id}-${n}` }; });
};

export type CatalogueRead = { products: Product[]; format: 'csv' | 'xml'; skipped: number; truncated: boolean };

const plain = (text: string): string => decodeEntities(text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

/** RFC 4180 CSV: quoted cells may hold commas, quotes ("") and new lines. A semicolon or tab header is also accepted. */
export const parseCsvTable = (input: string): string[][] => {
  const src = input.replace(/^﻿/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = (firstLine.match(/\t/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? '\t' : (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = []; let cell = ''; let quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i += 1; } else if (ch === '"') quoted = false; else cell += ch;
      continue;
    }
    if (ch === '"' && cell === '') quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && src[i + 1] === '\n') i += 1; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((entry) => entry.some((value) => value.trim()));
};

const norm = (name: string): string => name.toLowerCase().replace(/^g:/, '').replace(/[^a-z0-9]+/g, '');
const FIELD_NAMES: Record<keyof Omit<Product, 'id'> | 'id', string[]> = {
  id: ['id', 'handle', 'sku', 'variantsku', 'productid', 'itemid'],
  title: ['title', 'name', 'productname', 'producttitle'],
  description: ['description', 'bodyhtml', 'body', 'shortdescription', 'content', 'summary'],
  price: ['price', 'variantprice', 'saleprice', 'regularprice'],
  brand: ['brand', 'vendor', 'manufacturer'],
  link: ['link', 'url', 'producturl', 'producturl', 'permalink'],
  imageUrl: ['imagelink', 'imagesrc', 'image', 'imageurl', 'images'],
};

const pick = (get: (key: string) => string, field: keyof typeof FIELD_NAMES): string => {
  for (const name of FIELD_NAMES[field]) { const value = get(name); if (value) return value; }
  return '';
};

const build = (get: (key: string) => string, fallbackId: string): Product | null => {
  const title = plain(pick(get, 'title'));
  if (!title) return null;
  const imageRaw = pick(get, 'imageUrl').split(/[\s,|]+/)[0] ?? '';
  const link = pick(get, 'link').trim();
  return {
    id: pick(get, 'id').trim() || fallbackId,
    title,
    description: plain(pick(get, 'description')).slice(0, 600),
    price: plain(pick(get, 'price')),
    brand: plain(pick(get, 'brand')),
    link: /^https?:\/\//i.test(link) ? link : '',
    imageUrl: /^https?:\/\//i.test(imageRaw) ? imageRaw : '',
  };
};

const readCsv = (text: string): CatalogueRead => {
  const table = parseCsvTable(text);
  if (table.length < 2) return { products: [], format: 'csv', skipped: 0, truncated: false };
  const header = table[0].map(norm);
  const byId = new Map<string, Product>();
  const order: string[] = [];
  let skipped = 0;
  table.slice(1).forEach((cells, index) => {
    const get = (key: string) => { const at = header.indexOf(key); return at >= 0 ? (cells[at] ?? '').trim() : ''; };
    const product = build(get, `row-${index + 1}`);
    // Shopify exports repeat a product's handle on extra rows (variants, images) with an empty title: those only add what is missing.
    const handle = get('handle');
    if (!product) {
      const existing = handle ? byId.get(handle) : undefined;
      if (existing) { existing.imageUrl ||= (get('imagesrc') && /^https?:\/\//i.test(get('imagesrc')) ? get('imagesrc') : ''); existing.price ||= plain(get('variantprice')); } else skipped += 1;
      return;
    }
    const key = handle || product.id;
    if (byId.has(key)) { skipped += 1; return; }
    byId.set(key, product); order.push(key);
  });
  const all = order.map((key) => byId.get(key)!);
  return { products: uniqueIds(all.slice(0, MAX_PRODUCTS)), format: 'csv', skipped, truncated: all.length > MAX_PRODUCTS };
};

const tagText = (block: string, name: string): string => {
  const match = new RegExp(`<(?:[a-z]+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:[a-z]+:)?${name}>`, 'i').exec(block);
  return match ? match[1] : '';
};

const readXml = (text: string): CatalogueRead => {
  const blocks = text.match(/<item\b[\s\S]*?<\/item>|<entry\b[\s\S]*?<\/entry>/gi) ?? [];
  const products: Product[] = []; let skipped = 0;
  blocks.forEach((block, index) => {
    const names = new Set((block.match(/<([a-z0-9_:]+)[\s>]/gi) ?? []).map((tag) => tag.replace(/[<>\s]/g, '').toLowerCase()));
    const get = (key: string): string => {
      for (const candidate of names) if (norm(candidate) === key) return tagText(block, candidate.replace(/^[a-z]+:/, ''));
      return '';
    };
    // Atom puts the address in <link href="...">.
    const atomLink = /<link\b[^>]*href=["']([^"']+)["']/i.exec(block)?.[1] ?? '';
    const product = build((key) => (key === 'link' && !get('link').trim() ? atomLink : get(key)), `item-${index + 1}`);
    if (product) products.push(product); else skipped += 1;
  });
  return { products: uniqueIds(products.slice(0, MAX_PRODUCTS)), format: 'xml', skipped, truncated: products.length > MAX_PRODUCTS };
};

/** Reads a feed. XML when the text starts with a tag, otherwise CSV. An empty result means nothing readable was found. */
export const parseCatalogue = (text: string): CatalogueRead => (/^\s*(<\?xml|<)/i.test(text) ? readXml(text) : readCsv(text));

const sentences = (text: string): string[] => (text.match(/[^.!?]+[.!?]?/g) ?? []).map((part) => part.trim()).filter((part) => part.length > 3).slice(0, 4);

/** The facts the ad may use for one product: its title, brand and the first sentences of its description; the price goes in as the offer. */
export const productToAdInput = (product: Product, options: { language: string; lengthSec: number; cta?: string; audience?: string }): AdScriptInput => ({
  productName: product.title,
  audience: options.audience,
  offer: product.price ? `Price: ${product.price}` : undefined,
  facts: [product.title, ...(product.brand ? [`Brand: ${product.brand}`] : []), ...sentences(product.description)],
  language: options.language,
  lengthSec: options.lengthSec,
  cta: options.cta,
});
