---
paths:
  - "package.json"
  - "package-lock.json"
---

# Dependencies

Skill: `nour-dependency-audit`.

- No new or upgraded package without the skill and the owner's yes.
- Look first for something already installed, then for an official Expo module.
- Install with `npx expo install`, so the version matches the SDK.
- Reject packages that send analytics, load remote code or need an account.
- After a change, run `npm audit` and `npx expo-doctor`, and report what they show.
- Remove a package in the same change that stops using it.
