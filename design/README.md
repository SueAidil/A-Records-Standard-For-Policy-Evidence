# Design: MVP screen mockups

`project/` holds the source of the 9 MVP screens from the Claude Design canvas
("Policy Evidence Finder – MVP Screens"). The `.dc.html` files need the Claude
Design runtime, so they don't open on their own in a browser.

To refresh the deployable static mockups after the canvas changes:

1. Copy the canvas's latest `project/*.dc.html` and `project/canvas.json` here.
2. Run `python3 scripts/export_mockups.py`.
3. Commit `design/` and `mockups/` together.

| # | Screen | Role shown |
|---|---|---|
| 1 | Dashboard | Policy officer |
| 2 | Evidence search (answer + insufficient evidence) | Policy officer |
| 3 | Evidence verification | Policy officer |
| 4 | Records list | Records officer |
| 5 | Register record (metadata standard) | Records officer |
| 6 | Record detail + versions | Records officer |
| 7 | Evaluation | Evaluator |
| 8 | Users | Admin |
| 9 | Sign in | Everyone |

All records, people and figures are synthetic sample data.
