# PhasorA-Bench 0.1

Question: can an AI find the fault in an MRI protocol and repair it, when physics does the grading?

## Case

- A normal protocol is drawn at random from four kinds: brain T2 and T1, heart cine and black-blood.
- One fault is added: undersampling, motion, too few averages, flip angle, echo time, λ too high, λ too low, or a coarse matrix. Twelve of the 100 cases have no fault.
- The fault must cost at least a factor of 1.5 in quality, or the case is drawn again.
- Four of six settings are hidden in every case, always including the faulty one. Motion is never recorded.
- The answerer sees the rest of the record, six values measured on the image, and the usual values of a scan without a fault.

## Answer

A diagnosis, a confidence, and new values for at most two settings. The new scan may take at most twice the time of the scan without the fault. Field strength, slice, sequence and motion cannot be changed.

## Score

Quality is the contrast between the two key tissues over the root-mean-square error inside the body.

`repair = ln(q_new / q_fault) / ln(q_clean / q_fault)`

A case counts as repaired from 0.5, and as made worse when quality falls by more than 10 %. For motion, "clean" is the same scan with motion correction, because motion cannot be undone. An unreadable answer counts as a wrong one with full confidence.

## Reference points, public cases (seed 2027)

| | Fault found | Repaired | Made worse | False alarm | Brier |
|---|---|---|---|---|---|
| Told the fault, usual repair | 100 % | 100 % | 0 % | 0 % | 0.00 |
| Statistical rules | 81 % | 81 % | 0 % | 17 % | 0.14 |
| Always λ and motion correction | 11 % | 38 % | 0 % | 100 % | 0.10 |
| Random guess | 12 % | 16 % | 3 % | 92 % | 0.11 |
| Change nothing | 12 % | 0 % | 0 % | 0 % | 0.11 |

The statistical rules are a naive Bayes classifier fitted on 232 separate cases (seed 41). It learned from the same generator, which a language model has not, so it is a demanding reference. With 88 faulty cases, 81 % has a 95 % interval of roughly 71 to 88 %.

**No language model has been measured yet.**

## Run it

```bash
npm run bench -- build           # rebuilds src/data/bench.json, about 6 minutes on 4 cores
npm run bench -- private 12345   # reference points on new cases
npm run bench -- model 10        # asks the model set in the environment; spends credit
```

## Known limits

- Simulated anatomy, single coil, simplified physics. The noise pattern is the same in all scans.
- Spin-echo times assume one line per excitation, so they are longer than on a real scanner.
- One fault per scan. Real scans can have several.
- The answerer reads measured values, not the image.
- The rule "the faulty setting is always hidden" is part of the task and helps every participant.
- Public cases can reach training data. Report results on private seeds too.
