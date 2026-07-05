# Product

## Register

brand

## Users

Two primary audiences:

**Restaurants** — owners and managers of restaurants in Mogadishu and Somali cities who currently source vegetables through unreliable informal markets. They visit this site to understand what the platform offers before signing up. They want confidence the supply is reliable and the process is simple.

**Suppliers / Farmers** — vegetable farmers and distributors in and around Somalia (Afgooye, Kismayo, Beledweyne, Jilib) who want to reach restaurant buyers directly without middlemen. They need to understand how listing works and what the business opportunity looks like.

Secondary: casual visitors, researchers, NGOs — people who want to understand the platform's impact on Somalia's food chain.

## Product Purpose

FreshSupply Somalia is the country's first digital vegetable supply and subscription platform. It solves a real logistics problem: Mogadishu restaurants waste hours every morning buying from unpredictable street markets, while farmers sell at low margins to middlemen. The platform connects them directly — restaurants subscribe to weekly/monthly vegetable plans, suppliers list inventory, and the system handles ordering and delivery coordination.

This website (the public-facing marketing site) is the first touchpoint. It must earn trust quickly, explain the value proposition in under 90 seconds of browsing, and convert visitors into registered restaurant or supplier accounts.

## Brand Personality

Grounded, dependable, forward-looking.

Three words: **Fresh. Reliable. Somali.**

Tone: confident without chest-thumping. Specific and factual. Warm without being folksy. Agricultural without being rustic.

Emotional goal: a restaurant owner should feel relief ("this solves my daily headache") and trust ("this looks professional and real"). A supplier should feel opportunity ("this is how I grow my business").

## Anti-references

- Generic green SaaS landing pages that could be about any "eco" product — avoid the sea of sameness.
- Over-animated startup showpieces that feel hollow and slow.
- Development-aid / NGO aesthetic (sans-serif on beige, stock photos of people holding vegetables in a field) — this is a commercial platform, not a charity.
- Airbnb-style soft pastels — too lifestyle, not operational enough.

## Design Principles

1. **Specificity over vague promise.** Name actual cities (Mogadishu, Kismayo, Afgooye), real product categories (tomatoes, onions, leafy greens), real workflows. Specificity builds trust faster than any headline.
2. **Earned simplicity.** The platform solves a complex logistics problem. The design must make it feel effortless without hiding the depth. Clarity first, cleverness second.
3. **Commercial credibility.** Stripe-grade polish, not startup-template gloss. Every spacing decision, every contrast ratio, every animation timing earns or loses trust.
4. **Context-honest motion.** Somalia's mobile internet infrastructure means animations must not gate content. Reveal on scroll must enhance what's already visible — never hide it behind a class that might not fire.
5. **One brand, two registers.** The internal dashboard (Glazey/orange) serves operators. This public site (FreshSupply/green) serves the public. They are the same product, different faces — keep the green palette contained to this surface.

## Accessibility & Inclusion

- WCAG 2.1 AA minimum. Body text ≥ 4.5:1 contrast against all backgrounds.
- Reduced motion: all keyframe animations wrapped in `prefers-reduced-motion: no-preference`.
- Keyboard navigable: navbar, FAQ accordion, contact form, testimonial slider — all reachable and operable via keyboard.
- Arabic/Somali text is LTR like English; no RTL handling needed. Use readable font sizes (body ≥ 16px).
