---
name: Checkout validation compatibility
description: Compatibility requirement between SOUQ checkout validation and its schema library.
---

The checkout form resolver must support the installed Zod major version. A resolver that only handles Zod 3 errors can reject invalid submissions instead of rendering field-level validation messages when used with Zod 4.

**Why:** Regression tests exposed an unhandled Zod 4 validation error during an empty checkout submission.

**How to apply:** When changing either `zod` or `@hookform/resolvers`, preserve major-version compatibility and verify an invalid checkout renders the required-field messages without creating an order.
