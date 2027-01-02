# Pull requests

A reader must see in one minute what a pull request does and what it can break. A machine checks the facts, so a large pull request is fine when its proof is good.

## The six parts

Use these headings, in this order.

| Part                       | Say                                                                                                                         |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **What and why**           | The problem, and what is different now                                                                                      |
| **Blast radius**           | Each changed package, each package that imports one of them, and what breaks if this is wrong                               |
| **Impacted**               | People, screens, commands, stored data and computers that notice it                                                         |
| **Not changed**            | What a reader could expect here, but stays as it was                                                                        |
| **Proof: red, then green** | One line `Kind: fix`, `feature`, `refactor`, `tests` or `documents`. The tests, what they said before and what they say now |
| **Risk and way back**      | One line `Risk: low` or `Risk: high`. How to go back, and what cannot be undone                                             |

Write plain English. This repository is public: no names of people, no private paths, no private addresses.

`node scripts/pr-check/judge.mjs --facts --base origin/main --head HEAD` prints the changed packages, the packages that import them and the risk.

## Red, then green

1. Write the test first. It fails on the old code because an assertion fails.
2. Change the code. The same test passes.
3. Clean up while the tests stay green.

A missing import or a compile error is not red. One exception: a test for a new function fails on the old code because the function is not there. That counts when the test also fails with an empty version of the function. If this cannot be shown, the result is called "red, weak".

No red test is needed for three kinds:

- `refactor`: the existing tests cover the code, do not change, and are green before and after.
- `tests`: only tests and test helpers change. A helper that product code imports is product code. The result says "green before and after, never seen red". Each changed test file runs 20 times in a row, because the change can be the repair of an unstable test.
- `documents`.

Each removed, skipped or weaker test needs a written reason, for every kind.

## What the check does

| Step     | Where                             | It reads or runs                                                                        |
| -------- | --------------------------------- | --------------------------------------------------------------------------------------- |
| CI       | every pull request                | types, lint and tests of the changed code                                               |
| PR proof | started by hand for one head      | the new and changed tests on the old code, then on the head; stricter lint on new lines |
| Merge PR | started by hand for the same head | the facts, the text, the risk and the proof. It runs no code of the pull request        |

- The risk comes from the changed paths, never from the author. The text may say a higher risk, not a lower one.
- A proof counts only for the exact head on the present main. A new commit on either side needs a new proof.
- The check runs from the code of main. A pull request cannot change its own judge.
- A test that is red on main and on the head does not stop. The result names it as "already red on main".
- A change of the check itself always stops and needs a person.

**When it stops and you are sure:** start Merge PR with `pass_reason`. The reason is posted on the pull request. This also works when the check itself breaks, so a broken check cannot stop its own repair. Private machine data always stops, and no reason helps. All sessions use one GitHub account, so the check cannot know who wrote the reason: only a lead may use it.

**What it does not do:** it does not stop a force-push or a release, it does not find copied code, and it does not protect against test code that attacks the machine it runs on. Browser tests run in CI and do not count as red here.
