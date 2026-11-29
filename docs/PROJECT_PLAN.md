# Project plan

## Goal
A Windows desktop companion (dock, launcher, widgets, top bar, activity pill, media,
visualizer, quick file access) that runs alongside Windows without replacing the shell.

It is inspired by the product idea of [Familiar](https://familiardesktop.com/). No code,
assets, branding or layouts were taken from it. The name, icon, themes and implementation
are original.

## Name
**Hearthdock**. On 2026-11-29 a GitHub repository-name search returned no results, and a
web search showed no software using that exact name. This is not a trademark clearance.

## Starting point
There was no existing code. The repository was created for this project.

## Constraint that shaped the work
Development happened on Linux, and the Windows Rust target could not be installed there.
So:
- logic that does not need Windows lives in `hearth-core` and is tested anywhere;
- Windows code lives in `hearth-platform` with no Tauri dependency, so it can be
  integration-tested;
- a GitHub Actions Windows runner compiles, tests, packages and launches the real app.

No person has used the app interactively on a Windows desktop yet. See
[TESTING.md](TESTING.md).

## Milestones
The foundation and feature modules (milestones 1–8) were written as one initial change
and then hardened through CI and review, so the history does not have one commit per
milestone. Status is tracked in [TASKS.md](../TASKS.md).
