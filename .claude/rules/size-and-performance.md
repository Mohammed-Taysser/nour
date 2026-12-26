---
paths:
  - "assets/**"
  - "scripts/data/**"
  - "app.json"
  - "package.json"
  - "src/app/mushaf/**"
  - "src/features/mushaf/**"
  - "src/db/**"
---

# Size and performance

Many people will install Nour on a cheap phone with little storage and paid mobile data.

- **State the size cost** of any new asset or package: compressed download and space on the phone. Measure it, don't guess.
- Don't add anything above 1 MB to the app without the owner's yes.
- Large optional content, such as audio, is never bundled. The user chooses it, sees its size first and can delete it.
- Reading must work with no connection once its pages are on the phone.
- Turning a page must not wait for the database. Write progress after the page settles.
- Don't keep every page font or query result in memory. Drop pages far from the current one.
- Test the reader on a real low-end Android phone before calling it fast.
