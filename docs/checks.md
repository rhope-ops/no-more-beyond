# The checks
| What | When | Where |
|---|---|---|
| No force-push, `main` stays, noreply address | each push | `scripts/git-hooks/pre-push` |
| Fast lints | each push | `scripts/check.sh --fast` |
| Keys and personal data | each push, each pull request, and in a Claude session what its commands, mails, documents and GitHub calls send out | `scripts/check_content.py` and its parts, settings in `.check` |
| Game tests that fit the change | each pull request | `scripts/check.sh`, `tools/check.py` |
| Westerlund's simulations, 8 parts | each pull request | `.github/workflows/simulation.yml` |
| Browser tests, 2 parts | each pull request or by hand | `.github/workflows/browser.yml` |

GitHub runs nothing on a push to `main`.

## Keys and personal data
The scan looks for e-mail addresses, phone numbers, ID numbers and access keys. It also compares with a list of names that is never in the repo:
- GitHub has the list as the secret `PII_GUARD_DENYLIST`.
- On a computer it is a file; `PII_GUARD_DENYLIST_FILE` holds its path. Never open, print or quote it, and delete a temporary copy when the work ends.
- Without the list a push stops. `python3 scripts/check_content.py --status` says whether it is there, never what is in it.
- A changed check runs its own test before a push. When that fails, or the check says nothing, the push stops.

Not read: pictures, sound and other binary files, the names of files and branches, and the message of a tag. A page that is published, or a text that goes out from your own terminal, is checked by hand first:
```
python3 scripts/check_content.py --stdin < text.md
```

Only the Administrator adds an exception to `.check`.
