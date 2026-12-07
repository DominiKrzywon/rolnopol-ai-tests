---
name: testing-feature-changes
description: Add and run focused Vitest unit tests when implementing new or changed Rolnopol behavior. Cover the happy path and a meaningful negative case for the affected helper, validator, or other testable unit.
---

# Unit tests for a feature change

Apply the [shared context](../CONTEXT.md) and [coding standards](../../../docs/CODING_STANDARDS.md).

1. Identify the changed contract and its callers. Read the corresponding suite in [tests/unit](../../../tests/unit) and check which outcomes already have coverage.
2. As part of implementation, add or update tests for one representative success and one meaningful failure or boundary. Choose inputs that would expose a regression in the changed behavior. For a bug fix, include the input that triggered it. Preserve existing cases that already prove one side.
3. Follow Arrange–Act–Assert. Keep related input and expected outcome together in a named case. Put shared or parameterized examples in the matching data module. Capture the actual result separately. Assert the observable value or error with a diagnostic that identifies the scenario. For rejected input, verify the specific reason when it is part of the contract.
4. Run the affected Vitest file using the repository test:unit script, for example `npm run test:unit -- tests/unit/staff.test.ts`. Expand verification to affected callers when shared behavior changes. For behavior observable only through the browser or HTTP, exercise that boundary with the existing Playwright project.
5. Report the behavior covered on each path, the command, and the actual outcome. State any remaining verification gap.
