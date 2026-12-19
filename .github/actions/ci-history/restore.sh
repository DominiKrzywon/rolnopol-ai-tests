set -euo pipefail
scope=$(printf '%s' "$GITHUB_WORKFLOW_REF" | sha256sum | cut -c1-16)
prefix="rolnopol-history-$scope"
name="$prefix-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
echo "name=$name" >> "$GITHUB_OUTPUT"
gh api --paginate "repos/$GITHUB_REPOSITORY/actions/artifacts?per_page=100" \
  --jq '.artifacts[] | select(.expired == false) | [.id, .name, .workflow_run.id] | @tsv' \
  > "$RUNNER_TEMP/ci-artifacts.tsv"
previous=$(awk -v prefix="$prefix" -v current="$name" \
  '$2 ~ ("^" prefix "-[0-9]+-[0-9]+$") && $2 != current && $1 > best {best=$1; run=$3} END {if(best) print best,run}' \
  "$RUNNER_TEMP/ci-artifacts.tsv")
if [[ -z "$previous" ]]; then
  echo "No retained history for this ref. Starting a new window."
  exit 0
fi
read -r artifact run <<< "$previous"
workflow=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$run" --jq '.path')
[[ "$workflow" == ".github/workflows/playwright-e2e-tests.yml" ]]
gh api "repos/$GITHUB_REPOSITORY/actions/artifacts/$artifact/zip" > "$RUNNER_TEMP/ci-history.zip"
unzip -p "$RUNNER_TEMP/ci-history.zip" records.json > "$RUNNER_TEMP/ci-previous.json"
echo "restored=true" >> "$GITHUB_OUTPUT"
