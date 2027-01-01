# Security policy

This is a hobbyist fan project: a browser game with peer-to-peer (WebRTC)
and LAN multiplayer. There are no accounts and no central game server, but
the LAN relay, multiplayer packet handling and release packaging still
deserve care.

## Supported versions

Only the latest release / current `master` (the GitHub Pages build) receives
fixes. Please reproduce on the current online build or latest release ZIP
before reporting.

## Reporting a vulnerability

Please report privately, not in a public issue:

1. Preferred: GitHub private vulnerability reporting — open the repository's
   **Security** tab and choose **Report a vulnerability**.
2. If that is unavailable, contact the maintainer through
   <https://github.com/mwbreur> and ask for a private channel, without
   including exploit details in the first message.

Useful reports include the build badge/commit or release version, browser
and OS, game mode (skirmish, LAN relay, online P2P), steps to reproduce and
impact — for example a crafted multiplayer packet or imported `.map`/`.zip`
file that crashes or compromises other players' browsers, or a LAN-relay
issue that exposes the host beyond the local network.

## What to expect

Best-effort, spare-time maintenance with no guaranteed timeline. Please give
the maintainer a reasonable chance to ship a fix before public disclosure.
Cheating in a peer-to-peer match against a modified client is a known
limitation of the architecture rather than a vulnerability; reports that
affect other players' machines or data are in scope.
