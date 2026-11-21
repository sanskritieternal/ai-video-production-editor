# Adult Content workspace proposal

Status: future product proposal, 8 November 2026. This is separate from the live Studio UI improvement plan. No app behavior or provider integration is changed by this document.

## Purpose

Offer an optional, separate workspace for adult-oriented creative projects when a chosen model provider explicitly permits the requested content. Do not market it as unrestricted or promise that a provider will accept every request. The app remains responsible for clear controls, accurate provider information, and defined boundaries.

## Product rules

1. **Explicit opt-in.** Keep the workspace out of the normal creation flow until an adult user enables it. Make the setting easy to turn off. Confirm the intended audience and access model before implementation.
2. **Provider eligibility.** Maintain a per-provider, per-model capability record based on current published terms and actual API behavior. Only list a provider as eligible for a content category when that provider permits it. Verify this record before release and when provider terms change. An “uncensored” marketing label is not sufficient evidence.
3. **User choice.** Show the selected provider, model, applicable limits, likely costs, and destination before submitting a job. Do not silently reroute a request to another provider.
4. **Honest moderation feedback.** If a provider rejects a request, show its status and a useful explanation. Do not silently soften, rewrite, or retry the prompt in this workspace; offer an explicit user-controlled revision path if appropriate.
5. **Separate visibility controls.** Let the user decide whether adult-content thumbnails and titles appear in recent projects, search, previews, notifications, and shared views. Use safe placeholders in surfaces outside the workspace by default.
6. **Defined prohibited content.** Establish and enforce boundaries for illegal or exploitative material, including sexual content involving minors and non-consensual intimate content. Provider permissiveness does not remove these boundaries.
7. **Privacy and retention.** Explain what stays local, what is sent to each provider, what a provider may retain, and how generated assets can be deleted or exported. Do not assume a local project makes cloud generation private.
8. **No feature loss.** Build the workspace as an addition. Preserve existing generation pages, provider settings, moderation reporting, project data, and normal workflows.

## Suggested workflow

1. Enable the optional workspace in settings after an age-appropriate access check and acknowledgement of its scope.
2. Choose a project, provider, model, and content category. Show the provider's current support and limits.
3. Compose the request and review cost/privacy information before sending.
4. Show queued, running, completed, failed, and provider-rejected states distinctly. Keep prompt revisions under user control.
5. Store results in the chosen project with visibility controls for thumbnails, search, and sharing.

## Design and implementation questions

- Which exact content categories are in scope, and which remain prohibited?
- Is access local to one device, tied to an account, or governed by an organization/project owner?
- Which providers and models explicitly permit each in-scope category today? Who maintains that matrix?
- How will local models be represented differently from cloud providers?
- Should the workspace use existing image/video generation pipelines or a separate job queue and asset library?
- How will existing prompt-moderation retry logic be disabled or made opt-in for this workspace without changing normal generation behavior?
- What should collaborators and exported project packages see when visibility is restricted?

## Before implementation

Write a feature specification answering the questions above, verify provider terms and integration behavior, and design the opt-in and visibility flows. Then capture the current live generation workflows and inventory their features under the [live Studio UI improvement plan](../docs/live-studio-ui-improvement-plan.md) before changing shared components.
