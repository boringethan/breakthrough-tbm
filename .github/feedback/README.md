# How feedback becomes a pull request

1. A player presses **Send feedback** in the game. It opens GitHub's new-issue form, filled in with their note, the machine, the lever settings and the gauge readings. They press Create.
2. The **Feedback** workflow labels the ticket `feedback`, and the [project board](https://github.com/users/boringethan/projects/3), which only you can open, picks it up.
3. An agent reads the ticket and decides whether the player is right. It can read this repository and edit `index.html` and `README.md`. It has no shell, no network and no way to publish.
4. The draft is tested on a machine with no secrets. Simulated operators play all 56 pairings of ground and machine, and Chrome starts every contract.
5. If everything passes, a pull request opens and asks for your review. If not, or if the agent disagrees or needs to know more, it says so on the ticket, adds `needs-owner` and assigns it to you.

So every ticket ends in something GitHub tells you about: a review request or an assigned ticket.

Merging the pull request closes the ticket and updates the site.

## One-time setup

The agent needs a Claude credential, stored as a repository secret. Either works:

- **Claude subscription:** run `claude setup-token`, sign in, then `gh secret set CLAUDE_CODE_OAUTH_TOKEN` and paste the token. Runs count against the plan. The token lasts a year.
- **API key:** create one with a monthly spending limit, then `gh secret set ANTHROPIC_API_KEY`. Runs are billed to that account.

Without one, tickets still arrive, go on the board and get assigned to you. The agent just stays quiet.

## Steering it

- Add the `agent` label to any ticket to have it drafted, or drafted again. It reads your comments and the player's.
- To pause it: Actions, Feedback, then "Disable workflow" in the menu.
- `prompt.md` is its brief. `guard.mjs` sets what a draft may touch.
- In `feedback.yml`, `A_DAY` and `EACH` limit how many tickets a day are drafted without you, in all and per player. In `draft.mjs`, `DOLLARS_A_TRY` and `TRIES` cap what one ticket can cost.

## What to look for in a review

The checks catch a broken game, not a wrong idea, and `guard.mjs` knows the usual tricks, not every trick. Read the change itself, and treat the agent's summary as a claim. The ticket came from a stranger, and so did the reasoning behind it.
