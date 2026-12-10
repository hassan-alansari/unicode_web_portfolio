---
name: SOUQ scope
description: User-confirmed catalogue size and checkout intent for SOUQ.
---

The user clarified: "each category 3 products so the total poducts 3*8". SOUQ should contain 24 products across the eight requested categories.

**Why:** This clarification supersedes the initial conflicting request for 50 products and five per category.

**How to apply:** Preserve three products per category unless the user changes the catalogue scope. The requested checkout is a demonstration, not real payment or fulfillment.

Signed-in shoppers' favorites and demo orders sync to Supabase under owner-only RLS. Guest favorites and orders remain browser-local; the cart remains browser-local for everyone.

**Why:** This keeps the existing guest checkout available while restricting account records to each authenticated user.

**How to apply:** Do not move guest data into an account automatically, and never use a service-role key in the browser.

Hosted Supabase's default SMTP is restricted to authorized team email addresses and can rate-limit confirmation messages. Customer sign-up needs a configured custom SMTP provider for reliable delivery.

**Why:** Recent Auth logs showed email-send rate-limit errors while unconfirmed users could not sign in.

**How to apply:** Keep the resend confirmation flow, but do not promise delivery until custom SMTP is configured in Supabase.
