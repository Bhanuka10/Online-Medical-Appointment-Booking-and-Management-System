# Contributing
This document explains how team members contribute to MediBook using Git and
GitHub.
## Branches
- `main` contains the stable version of the project.
- Every member creates their own branch for their work.
- Nobody pushes directly to `main`.
## Steps for each task
1. Get the latest code:
git checkout main
git pull
2. Create a new branch:
git checkout -b your-branch-name
3. Make your changes and save the files.
4. Commit the changes:
git add .
git commit -m "short description of the change"
5. Push the branch to GitHub:
git push -u origin your-branch-name
6. Open a pull request from your branch into `main`.
7. The team leader reviews and merges it.
## Rules
- Never commit `.env` files or Firebase service account keys.
- Run `npm test` before opening a pull request when you change backend code.
- Keep each commit small and focused on one change.