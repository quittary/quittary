# The launchpad: how Quittary launches, updates, and un-strands

The update channel has one job: the version a user intends to run is the
version they actually run, today and after every update. This document
describes the machinery that does it, the failure species it is built
against, and the honest residual limits.

## The species under control

**Versioned-shortcut stranding.** An update flow that writes
`Quittary <version>-<random>.lnk` per update and never replaces it leaves
the user's habit-click pinned to whatever version they first launched. The
desktop becomes a museum of stranding; the user quietly never receives
anything again. No crash, no complaint - attrition.

**Missing-shortcut silence.** If the shortcut never existed, or was deleted,
nothing in a install-only design ever recreates it. The user has no entry
point and no signal that one should exist.

**Channel dependency.** Self-update only works if the running version's
update machinery works. A user stranded on a version whose machinery is
broken or absent can never be reached by the channel again - the channel
cannot repair a break that predates it. Recovery requires a vector outside
the channel.

**Competing launch architectures.** When the first-run installer and the
self-update flow install to different layouts with different launch
contracts, they fight: each launch surface pins its own version, and the
user's experience depends on which icon they happened to click.

## The architecture

One canonical answer to "what launches Quittary":

- **The resolver** (`src/assets/quittary-launch.mjs`, installed at
  `~/.quittary/quittary-launch.mjs`) is a small dependency-free script that
  scans every install layout the product has ever used, selects the newest
  valid package by semver, and launches it against the workspace. It is the
  *stable interface*: it never depends on product internals, so any version
  - including one older than the machinery that wrote the resolver - can be
  launched through it. It carries a `LAUNCHPAD_VERSION` stamp and is only
  ever overwritten forward.
- **One constant shortcut** - exactly `Quittary.lnk` on Desktop and Start
  Menu - points at the resolver forever. Never versioned, never duplicated,
  repaired whenever wrong.
- **Self-healing**: every serve of the canonical end-user workspace
  (`~/.quittary/workspace`) re-runs `ensureLaunchpad` fire-and-forget.
  Install, update, or a plain daily launch all repair. A dev tree or test
  workspace never triggers it - the canonical-path gate is the containment
  contract.
- **The external recovery vector**: `site/quittary-setup.bat` is
  *versionless* - it resolves the latest release from the npm registry at
  runtime, installs it into the canonical `installations/` layout, writes
  the same launchpad, and sweeps obsolete stranding shortcuts. Any copy of
  it, however old, un-strands its user onto what is current today. That is
  the answer to channel dependency: when the channel cannot repair itself,
  this file can.
- **Obsolete-shortcut sweep**: repair passes remove `Quittary <ver>-*.lnk`
  and legacy bat-pinned shortcuts, but only when they provably point into
  quittary install locations. Foreign files - even ones with matching
  names - are never touched.

## What the update flow does now

`createInstaller` still verifies exactly as before (registry-pinned tarball,
sha512 integrity, attestation presence, workspace backup, owner
authorization gates). What changed is the launch answer: instead of writing
a per-update versioned shortcut, it runs the launchpad pass. The install
record (`state/update-launcher.json`) still drives the one-click restart,
whose port-handoff protocol is unchanged. The restart fallback scan treats
same-version installs as fungible - byte-equivalent for restart purposes -
instead of refusing ambiguity.

## Honest residual limits

- **Old install dirs accumulate.** Neither the update flow nor the sweep
  removes old package directories; disk is cheap and deletion of a version
  the user might roll back to is a destructive act. A future cleanup pass
  needs an explicit retention policy.
- **The first stranding generation is only reachable externally.** Users
  already stranded on pre-launchpad versions cannot receive this machinery
  through the channel - only the setup vector reaches them. Communications
  for the release that introduces the launchpad should tell existing users
  to run the setup once; after that, the channel is self-sustaining.
- **The npm-install integrity model differs between the two paths.** The
  in-dashboard flow verifies sha512 against registry metadata before
  extraction; the setup vector relies on npm's own integrity verification
  during install. Both refuse tampered content; the dashboard path is
  stricter by design because it also gates on owner authorization.
- **Linux/macOS get the resolver and a launch script, not shell
  integration.** The shortcut species is a Windows disease and that is
  where the repair depth lives.
