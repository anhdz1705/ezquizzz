# Git Workflow

Tai lieu nay la quy uoc Git workflow cho du an EzQuizzz. Mac dinh moi tinh nang moi se duoc tach branch tu `develop`, review qua Pull Request, sau do moi merge.

## Branches chinh

| Branch | Muc dich | Ghi chu |
| --- | --- | --- |
| `main` | Production code, luon stable va co the deploy | Chi merge tu `release/*` hoac `hotfix/*` qua PR |
| `develop` | Integration branch, gom code moi nhat da review | Feature va bugfix merge ve day |
| `feature/*` | Phat trien tinh nang moi | Tao tu `develop`, merge ve `develop` |
| `bugfix/*` | Sua bug tren `develop` | Tao tu `develop`, merge ve `develop` |
| `hotfix/*` | Sua loi critical tren production | Tao tu `main`, merge ve `main` va `develop` |
| `release/*` | Chuan bi release version moi | Tao tu `develop`, merge ve `main` va `develop` |

## Branch naming

Format:

```text
<type>/<ticket-id>-<short-description>
```

Vi du:

```text
feature/US-001-user-registration
feature/US-002-quiz-listing
bugfix/BUG-023-fix-login-validation
hotfix/SEC-001-patch-sql-injection
release/v1.0.0
```

## Commit message

Dung Conventional Commits:

```text
<type>(<scope>): <subject>

<body>

<footer>
```

Type thuong dung:

| Type | Khi nao dung | Vi du |
| --- | --- | --- |
| `feat` | Tinh nang moi | `feat(auth): add JWT authentication` |
| `fix` | Sua bug | `fix(user): resolve password validation` |
| `docs` | Chi thay doi tai lieu | `docs(api): add endpoint guide` |
| `style` | Format, khong doi logic | `style(ui): fix indentation` |
| `refactor` | Refactor code | `refactor(auth): extract token helper` |
| `test` | Them/sua tests | `test(auth): add login tests` |
| `chore` | Maintenance | `chore(deps): update dependencies` |

Tranh commit message chung chung nhu `fix bug`, `update code`, `WIP`, `test`.

## Workflow phat trien tinh nang

1. Cap nhat `develop`.

```bash
git switch develop
git pull origin develop
```

2. Tao branch moi tu `develop`.

```bash
git switch -c feature/US-001-user-registration
```

3. Commit theo convention.

```bash
git add .
git commit -m "feat(auth): add user registration"
```

4. Push branch len remote.

```bash
git push -u origin feature/US-001-user-registration
```

5. Tao Pull Request vao `develop`.
6. Request review, sua feedback neu co.
7. Khi approved va tests pass, dung Squash and merge.

## Workflow sua bug

Bug tren `develop`:

```bash
git switch develop
git pull origin develop
git switch -c bugfix/BUG-023-fix-login-validation
```

Bug critical tren production:

```bash
git switch main
git pull origin main
git switch -c hotfix/SEC-001-patch-sql-injection
```

Sau khi merge hotfix vao `main`, can merge/cherry-pick lai vao `develop`.

## Branch protection nen cau hinh tren GitHub

Cho `main`:

- Require a pull request before merging.
- Require approvals.
- Require status checks to pass before merging.
- Restrict direct pushes neu team co team lead.
- Khong force push.

Cho `develop`:

- Require a pull request before merging.
- Require approvals.
- Require status checks to pass before merging khi da co CI.
- Khong force push.

## Nguyen tac review

Khi review:

- Doc PR description va issue lien quan truoc.
- Kiem tra logic, validation, security va luong loi.
- Chay local neu thay doi co rui ro.
- Gop y ro ly do va dua vi du neu can.

Khi nhan review:

- Doc ky tung comment.
- Giai thich neu co ly do ky thuat.
- Cap nhat code va reply tung comment da xu ly.
