# Documentary version SOP (owner, 28 December 2026)

Semantic versions always count in order, never skipping a step:
0.0.1, 0.0.2, … 0.0.9, then 0.1.0, 0.1.1, … 0.1.9, 0.2.0, … 0.9.9, then 1.0.0.
Under no circumstances skip: never 0.0.6 → 0.1.0, never 0.2.1 → 1.3.0.

The oldest release of a scene is 0.0.1. Each newer re-release is exactly one
step up the count. The version selector shows four options only:

1. Latest paid — the newest release; people pay to see it.
2. Latest free — the release before it.
3. Old — the one before that.
4. Oldest — the first release.

Older ones between Old and Oldest are not shown. When a new re-release lands,
every label shifts down one role to make way for it: the old Latest paid
becomes Latest free, Latest free becomes Old, and so on.
