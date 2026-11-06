# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js with TypeScript on Vercel, PostgreSQL through Prisma, own email-and-password sessions, and Mercado Pago as the planned payment provider. Payment integration is pending; access is granted manually until then.

## Users

- Community owners who create, brand, staff, monetize, and operate their own communities.
- Community administrators, community managers, agents, moderators, and instructors who operate inside a community.
- Customers and members who purchase plans, consume courses, participate in community spaces, and track progress.

## Product Purpose

Enable a community owner to create a branded community, invite and delegate staff roles, publish learning content, sell memberships and courses in a supported local currency, and manage members and revenue. Success means an owner can operate and monetize a community without engineering assistance while the platform safely isolates tenants and automates entitlement and payout state.

## Positioning

A multi-tenant operating system for independent communities that combines a Skool-like membership and learning experience with owner-controlled branding, delegated staff administration, and localized Mercado Pago payments.

## Operating Context

- A person creates an account and establishes a community tenant.
- The owner invites administrators, managers, agents, moderators, and instructors with scoped permissions.
- The owner configures branding, plans, courses, content, and payment settings.
- Customers purchase community access through Mercado Pago in the community's supported local currency.
- One Platform Owner account administers the platform: verifies institutions, approves white-label requests, and suspends communities or users.
- Community tenants can be creators, training institutes, universities, companies, or non-profits.
- White-label branding activates only after Platform Owner approval.
- A public REST API with per-community keys lets organizations connect external systems.

## Capabilities and Constraints

- Multi-tenant isolation for all community-owned data.
- Global platform roles and community-scoped operational roles.
- Role, subscription, and content entitlement are separate concerns.
- Owner, administrator, manager, agent, moderator, instructor, member, and client/member behaviors must remain distinguishable.
- A community owner can configure local-currency pricing through Mercado Pago.
- Mercado Pago Connect or platform-collection flows must support direct merchant onboarding where available and a documented fallback where Connect is unavailable.
- Payments activate access through verified, idempotent webhooks rather than browser redirects.
- Financial records must preserve original amount and currency and use an auditable ledger.
- The first implementation targets a responsive web application deployed on Vercel and connected to GitHub.
- Exact production Mercado Pago account configuration, tax treatment, country availability, and commercial terms remain external deployment decisions.

## Brand Commitments

- The product company and platform brand is **Koru Hub**.
- The wordmark uses Outfit Bold or ExtraBold and the supplied vectorized Koru spiral artwork.
- The product ships light and dark themes. The core palette uses `#F9FAFB` as the light application ground, `#1A1D21` as primary ink, `#B88655` as Koru Copper, `#00E5FF` as the Cyan Core, and `#6B7280` as secondary text.
- Koru Copper structures the identity and secondary controls; Cyan Core is reserved for primary calls to action and meaningful data marks.
- The product must look aesthetically refined and distinctive rather than generic or template-based.
- Member-facing and owner-admin surfaces may differ in density while sharing one coherent visual system.
- No invented testimonials, customers, performance claims, or commercial statistics.

## Evidence on Hand

- A static code graph of the legacy Moodle, Moodle XP block, and Doodle PHP application is available in the parent folder under `graphify-out`; it does not describe this codebase.
- It documents legacy capabilities including authentication, OAuth, TOTP, courses, quizzes, submissions, flashcards, certificates, AI features, gamification, community content, and multiple database schema versions.
- The legacy source files themselves and production brand assets are not present in this workspace.

## Product Principles

- Tenant isolation is mandatory, not an optional filter.
- Roles describe authority; subscriptions describe payment state; entitlements describe access.
- Owner branding and delegated administration are first-class capabilities.
- Local payments should feel native to the community's market.
- Premium visual craft and accessible operation ship together.

## Accessibility & Inclusion

WCAG 2.2 AA is the target. The product must work with keyboard navigation, assistive technology, reduced motion, and responsive layouts from 390px mobile through desktop.
