# Recipe: changing the Node.js version matrix

The CI `check` job runs a matrix of Node.js versions, and each matrix
entry produces a status check named `check (node <version>)`. The
`default branch` ruleset requires those checks **by exact name**, so
the matrix and the ruleset are coupled — change one without the other
and they fall out of sync.

## The gotcha

If you remove a Node version from the matrix but leave it in the
ruleset's required checks, GitHub keeps waiting for a status that no
job will ever report. The pull request shows that check as
**"Expected"** and is blocked. The ruleset has no bypass, so nothing
merges until the check comes out of the ruleset. Conversely, a version
you add to the matrix does not gate merges until it is added to the
required checks too.

## Steps

1. Edit the matrix in `.github/workflows/ci.yml`:

   ```yaml
   matrix:
     node: [22, 24, 26]
   ```

2. Resolve the ruleset id by name rather than hardcoding it (the id
   changes if the ruleset is ever recreated):

   ```sh
   RULESET_ID=$(gh api repos/goodnight-dev/utils/rulesets \
     --jq '.[] | select(.name == "default branch") | .id')
   ```

3. Read the ruleset, rewrite the `check (node …)` contexts, and write
   it back in one pipeline. Going through the live ruleset preserves
   every other rule plus its conditions and bypass actors, and the
   filter replaces only the `check (node …)` contexts, so every other
   required check, such as `workflows`, stays. Each check names
   `integration_id` 15368, GitHub Actions, so no other source can
   report it:

   ```sh
   gh api repos/goodnight-dev/utils/rulesets/"$RULESET_ID" \
     | jq '{
         name, target, enforcement, conditions, bypass_actors,
         rules: (.rules | map(
           if .type == "required_status_checks"
           then .parameters.required_status_checks |= (
             map(select(.context | startswith("check (node ") | not)) + [
               {context: "check (node 22)", integration_id: 15368},
               {context: "check (node 24)", integration_id: 15368},
               {context: "check (node 26)", integration_id: 15368}
             ]
           )
           else . end
         ))
       }' \
     | gh api --method PUT repos/goodnight-dev/utils/rulesets/"$RULESET_ID" \
       --input -
   ```

4. Confirm the required set has one `check (node …)` context for each
   version in the matrix, beside the other required checks:

   ```sh
   gh api repos/goodnight-dev/utils/rulesets/"$RULESET_ID" \
     | jq -c '.rules[] | select(.type == "required_status_checks")
              | .parameters.required_status_checks'
   ```

5. If the change moves the oldest version in the matrix, move the
   `engines.node` floor to match, in three places: every
   `packages/*/package.json`, the package scaffold
   (`templates/package/package.json.hbs`), and the example manifest in
   [Adding a package](./adding-a-package.md). The scaffold is the easy
   one to miss — a stale floor there reappears in every new package.

## Order

The ruleset has no bypass, so the order of the two changes decides
whether the matrix pull request can merge:

- **Removing a version:** take its check out of the ruleset (steps 2
  to 4) just before you merge the matrix change. The pull request
  never reports the removed check, so it stays blocked while the
  ruleset still requires it.
- **Adding a version:** merge the matrix change first, then add the
  new check. Added earlier, it would hold every open pull request
  whose CI does not run that version yet.
