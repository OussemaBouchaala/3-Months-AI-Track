# Measure usability
**Topic:** task success, time on task, and the System Usability Scale, computed from a real test session.

## Real example
Scoring one SUS questionnaire for a banking app (different product, the standard formula):

```python
answers = [4, 2, 4, 2, 3, 3, 4, 2, 3, 2]          # 1 = strongly disagree ... 5 = strongly agree
score = sum((a - 1) if i % 2 == 0 else (5 - a) for i, a in enumerate(answers)) * 2.5
print(score, "-> above the average of 68" if score >= 68 else "-> below average")
```

Questions alternate positive and negative so people can't tick "5" all the way down. 68 is the average across thousands of studies.

## On your project
Prepare three tasks from your scope ("find which contract a clause comes from") and watch 3 to 5 people do them **without helping**. Note the time, the success and the errors, then ask the 10 SUS questions, and put it all in this file.
