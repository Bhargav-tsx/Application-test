---
description: Engineering quality, safety, and evidence rules for repository code.
applyTo: "**"
---

- Follow existing naming, formatting, architecture, and error-handling conventions.
- Keep functions cohesive and changes minimal.
- Add or update tests for changed behavior.
- Validate input at trust boundaries and handle errors explicitly.
- Avoid logging credentials, tokens, personal data, or sensitive payloads.
- Consider accessibility, performance, security, and backward compatibility.
- Do not suppress errors or weaken tests merely to obtain a pass.
- Document assumptions and unresolved risks.
