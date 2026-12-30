# Contributing

Thank you for helping. The most useful things don't need any code:

- **A prayer time that is wrong**, with your mosque's or authority's official time.
- **A mistake in a religious text**, with a source someone else can open.
- **Something that doesn't work on your phone**, above all alerts.

There is an [issue form](https://github.com/Ahmed23016/Orbit/issues/new/choose) for each.

## Before you write code

Open an issue first for anything larger than a small fix. Orbit is kept small on purpose. The [backlog](docs/BACKLOG.md) lists what is
planned and what was decided against, such as accounts, ads, analytics and streaks shared with others.

No licence has been chosen for Orbit yet. Please ask in an issue how your contribution would be used before you spend much time on it.

## Making a change

1. Work on a new branch from `main`, one subject per branch.
2. Set up the project as in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).
3. Run all three; all must pass:

   ```bash
   npm run lint
   npm test
   npm run build
   ```

4. Open a pull request that says what changes for the user, and what you couldn't test.

## What every change has to respect

- **Religious texts** need a source with a number, never memory. Follow the steps in
  [RELIGIOUS-CONTENT.md](docs/RELIGIOUS-CONTENT.md#adding-or-changing-a-text).
- **Calculation methods** need official times to compare with. See [CALCULATION-METHODS.md](docs/CALCULATION-METHODS.md#adding-or-changing-a-method).
- **Existing records, settings and backups** must keep working.
- **English and Arabic** change together. Say so if the Arabic needs a native speaker.
- **What someone can do by accident** needs Undo.
- **Look at it** on a small phone (335 px) and a computer, light and dark, in Arabic, and with the largest text.

[AGENTS.md](AGENTS.md) has the detailed rules, also for people who work with an AI assistant.
