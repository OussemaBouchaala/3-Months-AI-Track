# Four puzzles
**Topic:** everything from today, in the forms interviewers love.

## Real example
One warm-up puzzle, solved step by step:

```python
row = [0, 0]
grid = [row, row]      # two references to one row
grid[0][0] = 9
print(grid)

grid = [[0, 0] for _ in range(2)]   # two different rows
grid[0][0] = 9
print(grid)
```

How to solve any of them: list the objects, draw an arrow from each name to its object, then follow the arrows line by line.

## Your mission
Predict all four outputs **before** running. This is the real test of today.

## Steps
1. Write one line per puzzle in "What will it print?".
2. **Run**: each line of your prediction is marked ✓ or ✗.
3. For every miss, step through it in [Python Tutor](https://pythontutor.com/visualize.html#mode=edit).
4. Fill `EXPLAIN` with one line per puzzle.

## Done when
**Check** finds an explanation for each puzzle.
