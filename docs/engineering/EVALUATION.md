# SUTRA engineering evaluation

SUTRA evaluates external collaboration as a capability tradeoff, not as an assumption that more agents are better.

A recorded current-data task showed the direct model declining to invent current listings while SUTRA with Deadline Desk acquired live board data through the external capability. The collaborative path used materially more calls, latency and reported tokens; its value was the additional current-data capability.

A recorded translation task preserved the date in the direct baseline while one collaborative run changed the year incorrectly. The collaborative path was slower and used more calls/tokens. A later run preserved the date, demonstrating non-deterministic model-mediated behavior rather than guaranteed improvement.

Evaluation policy: compare against an explicit baseline, preserve failure/negative controls, separate execution success from factual correctness, report overhead when observed, avoid generalizing from one task class, and label fixture/historical-live/current-live evidence separately.

Executable benchmark fixtures live under [../evaluation](../evaluation/).
