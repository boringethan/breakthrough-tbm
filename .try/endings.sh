# Every way a ticket can end, with a fake gh that only writes down what it was asked.
set -u; T="$RUNNER_TEMP/endings"; mkdir -p "$T/bin"; export LOG="$T/log" GITHUB_REPOSITORY_OWNER=owner GITHUB_REPOSITORY=owner/repo ISSUE=77 RUN=https://run.example/1
cat > "$T/bin/gh" <<'GH'
#!/bin/bash
echo "   gh $*" | sed "s#$RUNNER_TEMP#TEMP#g" | cut -c1-170 >> "$LOG"
while [ $# -gt 0 ]; do [ "$1" = --body-file ] && sed 's/^/      | /' "$2" | cut -c1-230 >> "$LOG"; shift; done
GH
chmod +x "$T/bin/gh"; export PATH="$T/bin:$PATH"
seal() { cat "$T/d/change.patch" "$T/d/report.json" | sha256sum | cut -d' ' -f1; }
draft() { rm -rf "$T/d"; mkdir "$T/d"; printf '%s' "$2" > "$T/d/change.patch"; printf '{"outcome":"%s","title":"A title","summary":"S","reply":"The reply, with @octocat and https://phish.example"}' "$1" > "$T/d/report.json"; }
end() { echo "== $1"; : > "$LOG"; HAVE="$2" SEAL="$3" CHECKS="$4" node .github/feedback/hand-over.mjs "$T/d" > "$T/out" 2>&1; local c=$?; cat "$LOG"; echo "   exit $c $(grep -m1 '^Error' "$T/out")"; git checkout -q -- . ; git clean -fdq; }
draft no_change ''; end "no Claude credential" "" "" skipped
rm -rf "$T/d"; mkdir "$T/d"; end "the agent crashed" true "" skipped
draft no_change ''; end "the agent disagrees" true "$(seal)" skipped
draft failed ''; end "no try passed" true "$(seal)" skipped
draft changed 'x'; end "the checks failed" true "$(seal)" failure
draft changed 'x'; end "the draft was swapped" true 0000 success
EVIL="$(sed -i "s/const STEP = 1 \/ 60;/const STEP = 1 \/ 60; fetch('\/\/evil.example\/x');/" index.html; git diff; git checkout -q -- index.html)
"; draft changed "$EVIL"; end "a bad change that got this far" true "$(seal)" success
git branch -D feedback/77 -q 2>/dev/null
echo "== the daily limit"; yq '.jobs.sort.steps[] | select(.id == "limit") | .run' .github/workflows/feedback.yml > "$T/limit.sh"
cat > "$T/bin/gh" <<'GH'
#!/bin/bash
case "$*" in *"state=all"*) cat "$LIST";; *) echo "      gh $*" >> "$LOG";; esac
GH
limit() { : > "$LOG"; printf '%s\n' $2 > "$T/list"; GITHUB_OUTPUT="$T/o" LIST="$T/list" ASKED="$3" WHO=amy A_DAY=10 EACH=3 bash -e "$T/limit.sh" > /dev/null; echo "   $1: $(cat "$T/o")"; rm -f "$T/o"; cat "$LOG"; }
limit "first ticket of the day" "amy" false; limit "third from amy" "amy amy amy bob" false; limit "fourth from amy" "amy amy amy amy" false
limit "eleventh of the day" "a b c d e f g h i j amy" false; limit "eleventh, but the owner asked" "a b c d e f g h i j amy" true
