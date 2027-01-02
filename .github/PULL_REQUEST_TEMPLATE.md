<!-- The six parts are described in docs/pull-requests.md. Keep the headings. A check reads them before the merge. -->

## What and why

<!-- The problem, and what is different now. Two to five sentences that a person without the code can follow. -->

## Blast radius

<!-- Name each changed package, and each package that imports one of them. What breaks if this is wrong?
     node scripts/pr-check/judge.mjs --facts --base origin/main --head HEAD prints the facts. -->

## Impacted

<!-- Who or what notices: people, screens, commands, stored data, other computers. -->

## Not changed

<!-- What a reader could expect here, but is left as it was. -->

## Proof: red, then green

Kind: fix

<!-- Kind is fix, feature, refactor, tests or documents. Name the tests, what they said on the old code and what they say now.
     Name each test that you removed, skipped or made weaker, with the reason. -->

## Risk and way back

Risk: low

<!-- Why this risk. How to go back, and what cannot be undone. -->
