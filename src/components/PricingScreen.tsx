
import React, { useEffect, useMemo, useState } from 'react';
import { CostLineItem, CostRate, CostSettings, SubscriptionPlan, UsageLedger, UsageProvider, UsageKind, UsageUnit } from '../types';
import { LockIcon } from './icons';
import { STRIPE_PLANS } from '../config/stripe';
import { subscriptionService } from '../services/subscriptionService';
import { printHtml } from '../utils/helpers';
import { notify } from '../services/appDialogs';
import { partialNote, summarizeByScene, summarizeUsage } from '../utils/usageCost';
import { buildInvoiceHtml, formatCurrency } from '../utils/invoiceHtml';
import { anyOverBudget, describeBudget, summarizeBudget, withBudgetTarget } from '../utils/costBudget';

interface PricingScreenProps {
    onSelectPlan: (plan: SubscriptionPlan) => void;
    onClose?: () => void;
    usageLedger?: UsageLedger;
    costSettings?: CostSettings;
    onUpdateCostSettings?: (settings: CostSettings) => void;
    projectName?: string;
    canView?: boolean;
    activeRole?: 'artist' | 'director';
}

const DEFAULT_SETTINGS: CostSettings = {
    currency: 'USD',
    usdToEurRate: 0.92,
    visibility: { artist: true, director: true },
    includeSoftwareFee: false,
    softwareFee: 0,
    softwareLabel: 'Software License',
    rates: [],
    extraLineItems: [],
    invoiceNotes: '',
};

const PricingScreen: React.FC<PricingScreenProps> = ({
    onSelectPlan,
    onClose,
    usageLedger,
    costSettings,
    onUpdateCostSettings,
    projectName,
    canView = true,
    activeRole = 'artist',
}) => {
    useEffect(() => {
        if (!onClose) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    const settings = costSettings || DEFAULT_SETTINGS;
    const entries = usageLedger?.entries || [];
    const [selectedModel, setSelectedModel] = useState('');
    const [newItemLabel, setNewItemLabel] = useState('');
    const [newItemAmount, setNewItemAmount] = useState('0');
    const fxRate = settings.usdToEurRate > 0 ? settings.usdToEurRate : 1;

    const toDisplayCurrency = (usdValue: number) =>
        settings.currency === 'EUR' ? usdValue * fxRate : usdValue;
    const fromDisplayCurrency = (displayValue: number) =>
        settings.currency === 'EUR' ? displayValue / fxRate : displayValue;

    // A line with no rate is "Not priced", never 0: the total is then partial and says so (plan 98, stage 1).
    const summary = useMemo(() => summarizeUsage(entries, settings.rates), [entries, settings.rates]);
    const partial = partialNote(summary);
    const estimates = usageLedger?.estimates;
    const byScene = useMemo(() => summarizeByScene(entries, settings.rates, estimates), [entries, settings.rates, estimates]);
    const hasEstimates = byScene.scenes.some((scene) => scene.estimate !== null);
    // Budget targets belong to the project and only warn (APP-823).
    const budgets = useMemo(() => summarizeBudget(entries, settings.rates, settings.budgetTargets), [entries, settings.rates, settings.budgetTargets]);
    const overBudget = anyOverBudget(budgets);

    const extraItems = settings.extraLineItems || [];
    const extrasTotal = extraItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const softwareTotal = settings.includeSoftwareFee ? settings.softwareFee : 0;
    const grandTotal = summary.pricedTotal + extrasTotal + softwareTotal;
    const canEdit = activeRole === 'director';
    const canSeeDetails = canView || canEdit;

    const modelRates = settings.rates.filter((rate) => rate.model);
    const fallbackRates = settings.rates.filter((rate) => !rate.model);

    const observedModels = useMemo(() => {
        const map = new Map<string, { provider: UsageProvider; kind: UsageKind; unitLabel: UsageUnit }>();
        entries.forEach((entry) => {
            if (!entry.model) return;
            if (!map.has(entry.model)) {
                map.set(entry.model, {
                    provider: entry.provider,
                    kind: entry.kind,
                    unitLabel: entry.unitLabel,
                });
            }
        });
        return Array.from(map.entries())
            .filter(([model]) => !modelRates.some((rate) => rate.model === model))
            .map(([model, info]) => ({ model, ...info }));
    }, [entries, modelRates]);

    const updateSettings = (updates: Partial<CostSettings>) => {
        if (!onUpdateCostSettings) return;
        onUpdateCostSettings({
            ...settings,
            ...updates,
            visibility: {
                ...settings.visibility,
                ...(updates.visibility || {}),
            },
        });
    };

    const handleRateUpdate = (id: string, value: number) => {
        const nextRates = settings.rates.map((rate) =>
            rate.id === id ? { ...rate, unitCost: fromDisplayCurrency(value) } : rate,
        );
        updateSettings({ rates: nextRates });
    };

    const handleAddLineItem = () => {
        const label = newItemLabel.trim();
        const amount = Number(newItemAmount);
        if (!label || !Number.isFinite(amount)) return;
        const nextItem: CostLineItem = {
            id: `item-${Date.now()}`,
            label,
            amount: fromDisplayCurrency(amount),
        };
        updateSettings({ extraLineItems: [...extraItems, nextItem] });
        setNewItemLabel('');
        setNewItemAmount('0');
    };

    const handleRemoveLineItem = (id: string) => {
        updateSettings({ extraLineItems: extraItems.filter((item) => item.id !== id) });
    };

    const handleExportJson = () => {
        const payload = {
            project: projectName || 'Untitled Project',
            exportedAt: new Date().toISOString(),
            currency: settings.currency,
            usage: summary.lines.map((line) => ({
                provider: line.provider,
                kind: line.kind,
                model: line.model || null,
                units: line.units,
                unitLabel: line.unitLabel,
                priced: line.priced,
                unitCost: line.unitCost === null ? null : toDisplayCurrency(line.unitCost),
                total: line.cost === null ? null : toDisplayCurrency(line.cost),
            })),
            unpricedLines: summary.unpricedLines,
            pendingAttempts: summary.pendingAttempts,
            partial: summary.partial,
            byScene: byScene.scenes.map((scene) => ({
                scene: scene.scene,
                entries: scene.entries,
                retries: scene.retries,
                pendingAttempts: scene.pendingAttempts,
                unpriced: scene.unpriced,
                cost: toDisplayCurrency(scene.cost),
                estimate: scene.estimate ? { amount: toDisplayCurrency(scene.estimate.amount), shots: scene.estimate.shots, basis: 'estimate' } : null,
                topShot: scene.topShot ? { shot: scene.topShot.shot, cost: toDisplayCurrency(scene.topShot.cost) } : null,
            })),
            budget: budgets.map((budget) => ({
                category: budget.category,
                target: budget.target === null ? null : toDisplayCurrency(budget.target),
                pricedTotal: toDisplayCurrency(budget.pricedTotal),
                partial: budget.partial,
                status: budget.status,
            })),
            extras: extraItems.map((item) => ({ ...item, amount: toDisplayCurrency(Number(item.amount) || 0) })),
            softwareFee: settings.includeSoftwareFee
                ? { label: settings.softwareLabel, amount: toDisplayCurrency(settings.softwareFee) }
                : null,
            total: toDisplayCurrency(grandTotal),
            notes: settings.invoiceNotes || '',
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `project-usage-${Date.now()}.json`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const handleExportPdf = () => {
        printHtml(buildInvoiceHtml({
            projectName,
            currency: settings.currency,
            toDisplay: toDisplayCurrency,
            summary,
            byScene,
            extraItems,
            includeSoftwareFee: settings.includeSoftwareFee,
            softwareLabel: settings.softwareLabel,
            softwareFee: settings.softwareFee,
            grandTotal,
            invoiceNotes: settings.invoiceNotes,
        }));
    };

    const handleSubscribe = async (priceId: string) => {
        try {
            await subscriptionService.checkout(priceId);
        } catch (e: any) {
            console.error("Subscription failed", e);
            notify(`Failed to start checkout: ${e.message}`, { tone: 'error' });
        }
    };

    return (
        <div className="min-h-screen bg-panel text-fg py-12 px-4 sm:px-6 lg:px-8 flex flex-col items-center justify-start relative overflow-x-hidden overflow-y-auto">
            {/* Background Ambience */}
            <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-accent/30 rounded-full blur-3xl"></div>
            <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-accent/30 rounded-full blur-3xl"></div>

            {onClose && (
                <button
                    onClick={onClose}
                    className="absolute top-6 right-6 text-sm text-fg-muted hover:text-fg border border-line rounded-full px-3 py-1 bg-panel/70"
                    aria-label="Close pricing screen"
                >
                    Close
                </button>
            )}

            {onClose && (
                <button
                    onClick={onClose}
                    className="fixed bottom-6 right-6 app-button app-secondary text-xs shadow-lg"
                    aria-label="Close pricing screen"
                    aria-keyshortcuts="Escape"
                    title="Close (Esc)"
                >
                    Close (Esc)
                </button>
            )}

            <div className="text-center max-w-3xl mx-auto mb-12 relative z-10">
                <div className="inline-flex p-3 bg-card rounded-full mb-6 border border-line shadow-xl">
                    <LockIcon className="w-8 h-8 text-accent" />
                </div>
                <h1 className="text-4xl font-extrabold sm:text-5xl sm:tracking-tight mb-4">
                    License Required
                </h1>
                <p className="text-xl text-fg-muted max-w-2xl mx-auto">
                    AI Video Production Editor is a premium tool. <br />
                    Purchase a lifetime license to unlock the full production suite.
                </p>
            </div>

            <div className="w-full max-w-5xl relative z-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {Object.values(STRIPE_PLANS).map((plan) => (
                    <div key={plan.id} className="flex flex-col bg-card rounded-2xl border border-line shadow-xl overflow-hidden transform transition-all hover:scale-[1.02] hover:border-accent/50">
                        {/* Header */}
                        <div className="bg-panel/50 p-6 text-center border-b border-line">
                            <h3 className="text-xl font-bold text-fg mb-2">{plan.name}</h3>
                            <div className="flex items-center justify-center text-fg">
                                <span className="text-3xl font-extrabold tracking-tight">€{plan.price}</span>
                                <span className="ml-2 text-sm font-medium text-fg-muted">/ {plan.interval === 'one_time' ? 'once' : plan.interval}</span>
                            </div>
                        </div>

                        {/* Features */}
                        <div className="p-6 bg-card flex-grow">
                            <ul className="space-y-3 mb-6">
                                <li className="flex items-center text-sm text-fg-muted">
                                    <CheckIcon />
                                    <span className="ml-3">Full Access to Studio</span>
                                </li>
                                {plan.id === 'byo' && (
                                    <li className="flex items-center text-sm text-fg-muted">
                                        <CheckIcon />
                                        <span className="ml-3">Bring Your Own Keys</span>
                                    </li>
                                )}
                                {plan.id === 'studio' && (
                                    <li className="flex items-center text-sm text-fg-muted">
                                        <CheckIcon />
                                        <span className="ml-3">Priority Support</span>
                                    </li>
                                )}
                            </ul>

                            <button
                                onClick={() => handleSubscribe(plan.priceId)}
                                className="block w-full bg-action hover:brightness-110 text-white font-bold py-3 px-4 rounded-lg text-center transition-all shadow-lg shadow-indigo-500/30 active:scale-95"
                            >
                                {plan.interval === 'one_time' ? 'Buy License' : 'Subscribe'}
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            <div className="w-full max-w-4xl mt-10 relative z-10">
                <div className="app-card p-6">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-semibold">Project Usage & Costs</h2>
                            <p className="text-xs text-fg-muted">Model-based pricing with editable rates; token-based items may need manual rates.</p>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-fg-muted">
                            <span>Role: {activeRole}</span>
                            <label className="sr-only" htmlFor="pricing-currency">Currency</label>
                            <select
                                id="pricing-currency"
                                className="app-select text-xs"
                                value={settings.currency}
                                onChange={(e) => updateSettings({ currency: e.target.value as CostSettings['currency'] })}
                                disabled={!canEdit}
                                aria-label="Display currency"
                            >
                                <option value="USD">USD</option>
                                <option value="EUR">EUR</option>
                            </select>
                            <span className="text-[10px] text-fg-subtle">USD→EUR {fxRate.toFixed(2)}</span>
                        </div>
                    </div>

                    {!canSeeDetails && (
                        <div className="mt-4 rounded-lg border border-line bg-panel/60 p-4 text-sm text-fg-muted">
                            Usage visibility is disabled for your role.
                        </div>
                    )}

                    {canSeeDetails && (
                        <>
                            <div className="mt-4 overflow-x-auto">
                                <table className="w-full text-xs text-fg-muted">
                                    <caption className="sr-only">Usage cost breakdown by provider and model</caption>
                                    <thead>
                                        <tr className="text-fg-subtle">
                                            <th scope="col" className="text-left pb-2">Provider</th>
                                            <th scope="col" className="text-left pb-2">Type</th>
                                            <th scope="col" className="text-left pb-2">Units</th>
                                            <th scope="col" className="text-left pb-2">Rate</th>
                                            <th scope="col" className="text-right pb-2">Subtotal</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {summary.lines.length === 0 && (
                                            <tr>
                                                <td colSpan={5} className="py-4 text-fg-subtle">
                                                    No usage recorded yet.
                                                </td>
                                            </tr>
                                        )}
                                        {summary.lines.map((line) => (
                                            <tr key={`${line.provider}-${line.kind}-${line.model || 'fallback'}`} className="border-t border-line">
                                                <td className="py-2">{line.provider}</td>
                                                <td className="py-2">{line.model || line.kind}</td>
                                                <td className="py-2">{line.units.toFixed(2)} {line.unitLabel}</td>
                                                <td className="py-2">{line.unitCost === null ? <span className="text-fg-subtle" title="No rate is set for this model. Add one under Rates; until then it is not in the total.">Not priced</span> : formatCurrency(toDisplayCurrency(line.unitCost), settings.currency)}</td>
                                                <td className="py-2 text-right">{line.cost === null ? <span className="text-fg-subtle">-</span> : formatCurrency(toDisplayCurrency(line.cost), settings.currency)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {byScene.tagged ? (
                                <div className="mt-4 overflow-x-auto" data-automation-id="pricing.byScene">
                                    <table className="w-full text-xs text-fg-muted">
                                        <caption className="text-left text-xs uppercase tracking-wider text-fg-subtle pb-2">Cost by scene</caption>
                                        <thead>
                                            <tr className="text-fg-subtle">
                                                <th scope="col" className="text-left pb-2">Scene</th>
                                                <th scope="col" className="text-left pb-2">Paid</th>
                                                <th scope="col" className="text-left pb-2">Retries</th>
                                                <th scope="col" className="text-left pb-2">Failed</th>
                                                <th scope="col" className="text-left pb-2">Costliest shot</th>
                                                {hasEstimates ? <th scope="col" className="text-right pb-2" title="A guess made before the batch started, from the app's price list. It is not a charge.">Estimate (not a charge)</th> : null}
                                                <th scope="col" className="text-right pb-2">Cost</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {byScene.scenes.map((scene) => (
                                                <tr key={scene.scene === null ? 'none' : scene.scene} className="border-t border-line" data-automation-id={`pricing.byScene.${scene.scene === null ? 'none' : scene.scene}`}>
                                                    <td className="py-2">{scene.scene === null ? 'No scene' : `Scene ${scene.scene}`}{byScene.topScene && scene.scene === byScene.topScene.scene ? <span className="ml-2 text-fg-subtle">(highest)</span> : null}</td>
                                                    <td className="py-2">{scene.entries}</td>
                                                    <td className="py-2">{scene.retries}</td>
                                                    <td className="py-2" title="Failed or cancelled attempts. The charge is not known, so they are not in the cost.">{scene.pendingAttempts}</td>
                                                    <td className="py-2">{scene.topShot ? `Shot ${scene.topShot.shot} · ${formatCurrency(toDisplayCurrency(scene.topShot.cost), settings.currency)}` : '-'}</td>
                                                    {hasEstimates ? (
                                                        <td className="py-2 text-right text-fg-subtle" data-automation-id={`pricing.byScene.estimate.${scene.scene === null ? 'none' : scene.scene}`}>
                                                            {scene.estimate ? `about ${formatCurrency(toDisplayCurrency(scene.estimate.amount), settings.currency)} (${scene.estimate.shots} ${scene.estimate.shots === 1 ? 'shot' : 'shots'})` : ''}
                                                        </td>
                                                    ) : null}
                                                    <td className="py-2 text-right">{formatCurrency(toDisplayCurrency(scene.cost), settings.currency)}{scene.unpriced ? <span className="ml-1 text-fg-subtle">+ {scene.unpriced} not priced</span> : null}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                    <p className="mt-2 text-[11px] text-fg-subtle">Only filming a shot and the bulk queue record the scene, and only while they run one at a time; parallel runs and other tools are under No scene. Failed attempts are not counted.{hasEstimates ? ' The estimate comes from the price list in this app, made before a batch started, for the shots filmed in that scene; it is a guess and not a charge.' : ''}</p>
                                </div>
                            ) : null}

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-sm text-fg" aria-live="polite">
                                <div>
                                    <div className="text-xs uppercase tracking-wider text-fg-subtle">Usage Total</div>
                                    <div className="text-lg font-semibold">{formatCurrency(toDisplayCurrency(summary.pricedTotal), settings.currency)}</div>
                                    {partial ? <div className="text-xs text-fg-subtle" data-automation-id="pricing.partial">{partial}</div> : null}
                                </div>
                                <div>
                                    <div className="text-xs uppercase tracking-wider text-fg-subtle">Grand Total</div>
                                    <div className="text-lg font-semibold">{formatCurrency(toDisplayCurrency(grandTotal), settings.currency)}</div>
                                    {partial ? <div className="text-xs text-fg-subtle">{partial}</div> : null}
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        onClick={handleExportJson}
                                        className="bg-raised hover:bg-raised-2 text-fg text-xs font-semibold px-3 py-2 rounded"
                                    >
                                        Export JSON
                                    </button>
                                    <button
                                        onClick={handleExportPdf}
                                        className="bg-action hover:brightness-110 text-white text-xs font-semibold px-3 py-2 rounded"
                                    >
                                        Export Invoice PDF
                                    </button>
                                </div>
                            </div>

                            <div className="mt-6 border-t border-line pt-4" data-automation-id="pricing.budget">
                                <h3 className="text-sm font-semibold">Budget targets</h3>
                                <p className="mt-1 text-xs text-fg-muted">Optional, saved with this project. A target only warns; it never stops any work. Leave a box empty for no target. Lines with no price are not counted, so a category is never called under budget while part of it is not priced.</p>
                                {overBudget ? <p className="mt-2 text-xs text-warn" role="alert" data-automation-id="pricing.budget.overall">At least one category is over its target.</p> : null}
                                <div className="mt-3 grid gap-2">
                                    {budgets.map((budget) => (
                                        <div key={budget.category} className="flex flex-wrap items-center justify-between gap-3 text-xs text-fg-muted" data-automation-id={`pricing.budget.${budget.category}`}>
                                            <div className="flex-1 min-w-[12rem]">
                                                <div className="font-semibold text-fg">{budget.label}</div>
                                                {budget.target !== null ? (
                                                    <div className={budget.status === 'over' ? 'text-warn' : 'text-fg-subtle'} data-automation-id={`pricing.budget.${budget.category}.status`}>{describeBudget(budget, (usd) => formatCurrency(toDisplayCurrency(usd), settings.currency))}</div>
                                                ) : (
                                                    <div className="text-fg-subtle">No target. {formatCurrency(toDisplayCurrency(budget.pricedTotal), settings.currency)} priced so far{budget.partial ? ' (partial)' : ''}.</div>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <input
                                                    className="app-input text-xs w-28"
                                                    type="number"
                                                    min={0}
                                                    step={1}
                                                    placeholder="No target"
                                                    value={budget.target === null ? '' : Number(toDisplayCurrency(budget.target).toFixed(2))}
                                                    onChange={(e) => {
                                                        const raw = e.target.value;
                                                        if (raw === '') { updateSettings({ budgetTargets: withBudgetTarget(settings.budgetTargets, budget.category, null) }); return; }
                                                        const value = Number(raw);
                                                        if (!Number.isFinite(value) || value < 0) return;
                                                        updateSettings({ budgetTargets: withBudgetTarget(settings.budgetTargets, budget.category, fromDisplayCurrency(value)) });
                                                    }}
                                                    disabled={!canEdit}
                                                    aria-label={`Budget target for ${budget.label}`}
                                                />
                                                <span className="text-[10px] text-fg-subtle">{settings.currency}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </>
                    )}
                </div>

                {canSeeDetails && (
                    <>
                        <div className="mt-6 grid gap-6 md:grid-cols-2">
                            <div className="app-card p-5">
                                <h3 className="text-sm font-semibold">Visibility & Software Fee</h3>
                                <p className="mt-1 text-xs text-fg-muted">Control who sees usage totals and add software cost.</p>
                                <div className="mt-4 space-y-3 text-xs text-fg-muted">
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={settings.visibility.artist}
                                            onChange={(e) => updateSettings({ visibility: { ...settings.visibility, artist: e.target.checked } })}
                                            disabled={!canEdit}
                                            aria-label="Show usage to artists"
                                        />
                                        Show to artists
                                    </label>
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={settings.visibility.director}
                                            onChange={(e) => updateSettings({ visibility: { ...settings.visibility, director: e.target.checked } })}
                                            disabled={!canEdit}
                                            aria-label="Show usage to directors"
                                        />
                                        Show to directors
                                    </label>
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={settings.includeSoftwareFee}
                                            onChange={(e) => updateSettings({ includeSoftwareFee: e.target.checked })}
                                            disabled={!canEdit}
                                            aria-label="Include software fee"
                                        />
                                        Include software fee
                                    </label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <input
                                            className="app-input text-xs"
                                            value={settings.softwareLabel}
                                            onChange={(e) => updateSettings({ softwareLabel: e.target.value })}
                                            placeholder="Software label"
                                            disabled={!canEdit}
                                            aria-label="Software fee label"
                                        />
                                        <input
                                            className="app-input text-xs"
                                            type="number"
                                            value={toDisplayCurrency(settings.softwareFee)}
                                            onChange={(e) => updateSettings({ softwareFee: fromDisplayCurrency(Number(e.target.value)) })}
                                            disabled={!canEdit}
                                            min={0}
                                            step={0.01}
                                            aria-label="Software fee amount"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="app-card p-5">
                                <h3 className="text-sm font-semibold">Additional Line Items</h3>
                                <p className="mt-1 text-xs text-fg-muted">Add manual charges for clients.</p>
                                <div className="mt-3 space-y-2">
                                    {extraItems.length === 0 && <div className="text-xs text-fg-subtle">No extras yet.</div>}
                                    {extraItems.map((item) => (
                                        <div key={item.id} className="flex items-center justify-between text-xs">
                                            <div>{item.label}</div>
                                            <div className="flex items-center gap-2">
                                                <span>{formatCurrency(toDisplayCurrency(Number(item.amount) || 0), settings.currency)}</span>
                                                <button
                                                    className="text-fg-subtle hover:text-fg"
                                                    onClick={() => handleRemoveLineItem(item.id)}
                                                    disabled={!canEdit}
                                                    aria-label={`Remove line item ${item.label}`}
                                                >
                                                    Remove
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <div className="mt-4 grid grid-cols-[1fr_110px_80px] gap-2">
                                    <input
                                        className="app-input text-xs"
                                        placeholder="Label"
                                        value={newItemLabel}
                                        onChange={(e) => setNewItemLabel(e.target.value)}
                                        disabled={!canEdit}
                                        aria-label="New line item label"
                                    />
                                    <input
                                        className="app-input text-xs"
                                        type="number"
                                        value={newItemAmount}
                                        onChange={(e) => setNewItemAmount(e.target.value)}
                                        disabled={!canEdit}
                                        min={0}
                                        step={0.01}
                                        aria-label="New line item amount"
                                    />
                                    <button
                                        className="app-button border border-line-strong text-xs"
                                        onClick={handleAddLineItem}
                                        disabled={!canEdit}
                                        aria-label="Add line item"
                                    >
                                        Add
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="mt-6 app-card p-5">
                            <h3 className="text-sm font-semibold">Model Rates</h3>
                            <p className="mt-1 text-xs text-fg-muted">Defaults follow public pricing ranges (midpoints). Adjust to match your billing.</p>
                            <div className="mt-3 grid gap-2">
                                {modelRates.map((rate) => (
                                    <div key={rate.id} className="flex items-center justify-between gap-4 text-xs text-fg-muted">
                                        <div className="flex-1">
                                            <div className="font-semibold">{rate.label || rate.model || `${rate.provider} ${rate.kind}`}</div>
                                            <div className="text-[10px] text-fg-subtle">{rate.model || '-'} · {rate.kind}</div>
                                            {rate.unitCost === 0 && (
                                                <div className="text-[10px] text-warn" data-automation-id={`pricing.zeroRate.${rate.id}`}>This rate is 0, so the model counts as free. Type its price, or leave 0 if it really is free.</div>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <input
                                                className="app-input text-xs w-24"
                                                type="number"
                                                value={toDisplayCurrency(rate.unitCost)}
                                                onChange={(e) => handleRateUpdate(rate.id, Number(e.target.value))}
                                                disabled={!canEdit}
                                                min={0}
                                                step={0.001}
                                                aria-label={`Rate for ${rate.label || rate.model || `${rate.provider} ${rate.kind}`}`}
                                            />
                                            <span className="text-[10px] text-fg-subtle">per {rate.unitLabel}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            {observedModels.length > 0 && (
                                <div className="mt-4 border-t border-line pt-3">
                                    <div className="text-xs text-fg-muted">Add rates for newly used models:</div>
                                    <div className="mt-2 flex items-center gap-2">
                                        <select
                                            className="app-select text-xs flex-1"
                                            value={selectedModel}
                                            onChange={(e) => setSelectedModel(e.target.value)}
                                            disabled={!canEdit}
                                            aria-label="Select model to add"
                                        >
                                            <option value="">Select model</option>
                                            {observedModels.map((item) => (
                                                <option key={item.model} value={item.model}>
                                                    {item.model}
                                                </option>
                                            ))}
                                        </select>
                                        <button
                                            className="app-button border border-line-strong text-xs"
                                            disabled={!canEdit || !selectedModel}
                                            onClick={() => {
                                                const match = observedModels.find((item) => item.model === selectedModel);
                                                if (!match) return;
                                                const fallback = fallbackRates.find((rate) => rate.provider === match.provider && rate.kind === match.kind);
                                                const newRate: CostRate = {
                                                    id: `model-${Date.now()}`,
                                                    provider: match.provider,
                                                    model: match.model,
                                                    kind: match.kind,
                                                    unitCost: fallback?.unitCost || 0,
                                                    unitLabel: match.unitLabel,
                                                    label: `${match.model} (custom)`,
                                                };
                                                updateSettings({ rates: [...settings.rates, newRate] });
                                                setSelectedModel('');
                                            }}
                                            aria-label="Add selected model rate"
                                        >
                                            Add
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="mt-6 app-card p-5">
                            <h3 className="text-sm font-semibold">Provider Fallback Rates</h3>
                            <p className="mt-1 text-xs text-fg-muted">Used when a model has no specific rate (average defaults).</p>
                            <div className="mt-3 grid gap-2">
                                {fallbackRates.map((rate) => (
                                    <div key={rate.id} className="flex items-center justify-between gap-4 text-xs text-fg-muted">
                                        <div className="flex-1">
                                            <div className="font-semibold">{rate.label || `${rate.provider} ${rate.kind}`}</div>
                                            <div className="text-[10px] text-fg-subtle">{rate.provider} · {rate.kind}</div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <input
                                                className="app-input text-xs w-24"
                                                type="number"
                                                value={toDisplayCurrency(rate.unitCost)}
                                                onChange={(e) => handleRateUpdate(rate.id, Number(e.target.value))}
                                                disabled={!canEdit}
                                                min={0}
                                                step={0.001}
                                                aria-label={`Fallback rate for ${rate.label || `${rate.provider} ${rate.kind}`}`}
                                            />
                                            <span className="text-[10px] text-fg-subtle">per {rate.unitLabel}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="mt-4">
                                <label htmlFor="pricing-invoice-notes" className="block text-xs text-fg-muted mb-1">Invoice Notes</label>
                                <textarea
                                    id="pricing-invoice-notes"
                                    className="app-textarea text-xs"
                                    rows={2}
                                    value={settings.invoiceNotes || ''}
                                    onChange={(e) => updateSettings({ invoiceNotes: e.target.value })}
                                    disabled={!canEdit}
                                />
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

const CheckIcon: React.FC = () => (
    <div className="flex-shrink-0 w-6 h-6 rounded-full bg-success/10 flex items-center justify-center">
        <svg className="w-4 h-4 text-success" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
        </svg>
    </div>
);

export default PricingScreen;
