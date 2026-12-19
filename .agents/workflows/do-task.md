---
description: Implement one numbered task from PLAN.md (usage: /do-task N)
---

The task number N is given after the command (for example `/do-task 3`). If no number was given, ask for it and stop.

1. Read `AGENTS.md` (rules) and `PLAN.md`. Find task N. If it is missing or already marked done, say so and stop.
2. Implement **only** task N so that it meets every acceptance criterion. Read only the files you need. Do not refactor or touch unrelated code. Ask before installing packages, running migrations or doing anything destructive.
3. Run the task's test command. If it fails, fix the problem and run it again. If it still fails after a few tries, stop and report the error output.
4. In `PLAN.md`, change task N's status from `[ ]` to `[x]`.
5. Reply with a short summary:
   - Files changed (one line each)
   - Test command run and its result
   - How to check it manually (1–3 steps)
   - Anything left unfinished or any assumptions you made
