import type { CostLineItem, CostSettings } from '../types';
import type { SceneCostSummary, UsageCostSummary } from './usageCost';
import { partialNote } from './usageCost.ts';

/**
 * The printed invoice / Invoice PDF as a pure function (APP-824), so it can be tested without a window.
 * The usage table has one line per model (a model's units add up across scenes, so a scene cannot be a column there); a second table
 * "Usage by scene" uses the same data as the Cost by scene screen (summarizeByScene). Both end in the same priced total.
 * An estimate never appears on an invoice: it is a guess, not a charge.
 */

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] as string));

export const formatCurrency = (value: number, currency: CostSettings['currency']) => {
  const absValue = Math.abs(value);
  const fractionDigits = absValue > 0 && absValue < 0.01 ? 6 : 2;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(fractionDigits)}`;
  }
};

export type InvoiceInput = {
  projectName?: string;
  currency: CostSettings['currency'];
  /** Turns an internal US dollar value into the display currency. */
  toDisplay: (usd: number) => number;
  summary: UsageCostSummary;
  byScene: SceneCostSummary;
  extraItems: CostLineItem[];
  includeSoftwareFee: boolean;
  softwareLabel: string;
  softwareFee: number;
  /** The grand total in US dollars: priced usage + extras + software fee. */
  grandTotal: number;
  invoiceNotes?: string;
};

export const buildInvoiceHtml = (input: InvoiceInput): string => {
  const { summary, byScene, currency } = input;
  const money = (usd: number) => formatCurrency(input.toDisplay(usd), currency);
  const partial = partialNote(summary);

  const usageRows = summary.lines
    .map((line) => {
      const rateLabel = line.unitCost === null ? 'Not priced' : money(line.unitCost);
      const totalLabel = line.cost === null ? '-' : money(line.cost);
      return `<tr><td>${escapeHtml(line.label)}</td><td>${line.units.toFixed(2)} ${escapeHtml(line.unitLabel)}</td><td>${rateLabel}</td><td>${totalLabel}</td></tr>`;
    })
    .join('');
  const extraRows = input.extraItems
    .map((item) => `<tr><td>${escapeHtml(item.label)}</td><td>-</td><td>-</td><td>${money(Number(item.amount) || 0)}</td></tr>`)
    .join('');
  const softwareRow = input.includeSoftwareFee
    ? `<tr><td>${escapeHtml(input.softwareLabel)}</td><td>-</td><td>-</td><td>${money(input.softwareFee)}</td></tr>`
    : '';

  // Only when at least one entry has a scene: otherwise the table would be a single "No scene" row repeating the usage total.
  const sceneSection = byScene.tagged
    ? `
              <h2>Usage by scene</h2>
              <table>
                <thead>
                  <tr><th>Scene</th><th>Paid entries</th><th>Retries</th><th>Cost</th></tr>
                </thead>
                <tbody>
                  ${byScene.scenes
        .map((scene) => {
          const name = scene.scene === null ? 'No scene' : `Scene ${scene.scene}`;
          const cost = `${money(scene.cost)}${scene.unpriced ? ` + ${scene.unpriced} not priced` : ''}`;
          return `<tr><td>${name}</td><td>${scene.entries}</td><td>${scene.retries}</td><td>${cost}</td></tr>`;
        })
        .join('')}
                  <tr class="total"><td>Usage total (priced)</td><td></td><td></td><td>${money(byScene.pricedTotal)}</td></tr>
                </tbody>
              </table>
              <p class="note">Usage entries that were not tagged to a scene are under No scene. Failed or cancelled attempts are not counted. The usage total here equals the priced usage above.</p>`
    : '';

  return `
          <html>
            <head>
              <title>Project Invoice</title>
              <style>
                body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
                h1 { margin: 0 0 8px; }
                h2 { margin: 24px 0 0; font-size: 14px; }
                table { width: 100%; border-collapse: collapse; margin-top: 12px; }
                th, td { border-bottom: 1px solid #ddd; padding: 8px; font-size: 12px; text-align: left; }
                .total { font-weight: bold; }
                .note { font-size: 11px; color: #555; }
              </style>
            </head>
            <body>
              <h1>Project Invoice</h1>
              <p>Project: ${escapeHtml(input.projectName || 'Untitled Project')}</p>
              <table>
                <thead>
                  <tr><th>Item</th><th>Units</th><th>Rate</th><th>Total</th></tr>
                </thead>
                <tbody>
                  ${usageRows}
                  ${extraRows}
                  ${softwareRow}
                </tbody>
              </table>
              ${sceneSection}
              <p class="total">Total: ${money(input.grandTotal)}</p>
              ${partial ? `<p>${escapeHtml(partial)}. The total does not include them.</p>` : ''}
              ${input.invoiceNotes ? `<p>${escapeHtml(input.invoiceNotes)}</p>` : ''}
            </body>
          </html>
        `;
};
